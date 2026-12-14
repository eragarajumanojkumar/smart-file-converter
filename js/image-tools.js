// Canvas helpers shared by the image editors and PDF renderer.
export const mime = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
export const limits = { imageMB: 20, pdfMB: 50, batchMB: 100, files: 30, pixels: 16000000, side: 8192 };
export const KB = 1024;
export const MB = KB * KB;
export const memoryMessage = 'This is too large for the browser. Try fewer files, smaller dimensions or a lower resolution.';

export function checkDimensions(width, height) {
  if (![width, height].every(n => Number.isInteger(n) && n > 0)) {
    throw new Error('Enter positive whole numbers for width and height.');
  }
  if (width > limits.side || height > limits.side || width * height > limits.pixels) {
    throw new Error(memoryMessage);
  }
}

// Check file signatures as well as names. Never interpret a selected file as HTML.
export async function validateFile(file, pdf) {
  const max = pdf ? limits.pdfMB : limits.imageMB;
  if (!file.size || file.size > max * MB) throw new Error('Choose a non-empty file up to ' + max + ' MB.');
  const header = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the file. Please select it again.'));
    reader.onload = () => resolve(String.fromCharCode(...new Uint8Array(reader.result)));
    reader.readAsArrayBuffer(file.slice(0, 1024));
  });
  const ext = file.name.toLowerCase().split('.').pop().replace(/^jpeg$/, 'jpg');
  if (pdf) {
    if (ext !== 'pdf') throw new Error('Unsupported format. Choose a PDF.');
    if (!header.includes('%PDF-')) throw new Error('Invalid or corrupted PDF.');
  } else {
    if (!Object.hasOwn(mime, ext)) throw new Error('Unsupported format. Choose JPG, PNG or WebP.');
    const magic = { jpg: '\xff\xd8\xff', png: '\x89PNG\r\n\x1a\n', webp: 'RIFF' };
    if (!header.startsWith(magic[ext]) || (ext === 'webp' && header.slice(8,12) !== 'WEBP')) {
      throw new Error('Invalid or corrupted image. Check the file format.');
    }
  }
  return ext;
}

export async function decodeImage(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
  } catch {
    throw new Error('Unable to open this image. It may be corrupted or too large.');
  } finally {
    URL.revokeObjectURL(url);
  }
  checkDimensions(image.naturalWidth, image.naturalHeight);
  return image;
}

export function createCanvas(width, height) {
  checkDimensions(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  if (!canvas.getContext('2d')) throw new Error(memoryMessage);
  return canvas;
}

export function encode(canvas, format, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob?.size) reject(new Error('Encoding failed. ' + memoryMessage));
      else if (blob.type !== mime[format]) reject(new Error('This browser cannot export ' + format.toUpperCase() + '. Try JPG or PNG.'));
      else resolve(blob);
    }, mime[format], format === 'png' ? undefined : quality);
  });
}

// Fit keeps the entire image. Crop fills the frame and can be positioned by the user.
export function drawImage(image, options, width, height) {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  if (options.background) {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, width, height);
  }
  const bounds = options.source || {x:0, y:0, w:1, h:1};
  const x = bounds.x*image.naturalWidth, y = bounds.y*image.naturalHeight;
  const w = bounds.w*image.naturalWidth, h = bounds.h*image.naturalHeight;
  const crop = options.fit === 'crop';
  const scale = crop ? Math.max(width/w, height/h) * options.zoom : Math.min(width/w, height/h);
  const left = (width - w * scale) * (crop ? options.x : 0.5);
  const top = (height - h * scale) * (crop ? options.y : 0.5);
  ctx.drawImage(image, x, y, w, h, left, top, w * scale, h * scale);
  return canvas;
}

// Measure the non-white part of a signature. Relative bounds work at any resolution.
function inkBounds(canvas) {
  const {width, height} = canvas;
  const pixels = canvas.getContext('2d').getImageData(0,0,width,height).data;
  let left = width, top = height, right = -1, bottom = -1;
  for (let y=0; y<height; y++) {
    for (let x=0; x<width; x++) {
      const i = (y*width+x)*4;
      if (pixels[i+3]<30 || Math.min(pixels[i],pixels[i+1],pixels[i+2])>235) continue;
      left = Math.min(left,x);
      right = Math.max(right,x);
      top = Math.min(top,y);
      bottom = Math.max(bottom,y);
    }
  }
  if (right<0) return null;
  left = Math.max(0,left-2);
  top = Math.max(0,top-2);
  return {x:left/width,y:top/height,w:(Math.min(width,right+3)-left)/width,h:(Math.min(height,bottom+3)-top)/height};
}

export async function inspectImage(file, format, trim = false) {
  const image = await decodeImage(file);
  const width = image.naturalWidth, height = image.naturalHeight;
  // Keep only a thumbnail in the list, even when many images are selected.
  const ratio = Math.min(1, 720 / Math.max(width, height));
  const canvas = drawImage(image, {}, Math.max(1, Math.round(width*ratio)), Math.max(1, Math.round(height*ratio)));
  const trimmed = trim ? inkBounds(canvas) : null;
  const thumbnail = await encode(canvas, 'png');
  canvas.width = 0;
  return {file, width, height, format, thumbnail, trimmed};
}

// Compare encoded bytes, never a quality percentage or a rounded KB label.
export async function processImage(item, options, signal) {
  const {file} = item;
  const format = options.format || item.format;
  const target = options.target;
  const original = {blob:file, width:item.width, height:item.height, format, unchanged:true};
  const canReuse = !options.width && format === item.format && !!target;
  if (canReuse && file.size <= target) return original;

  const image = await decodeImage(file);
  let width = options.width ?? item.width, height = options.height ?? item.height;
  let smallest = canReuse ? original : null;
  // Never change requested passport/signature dimensions to meet a size limit.
  const shrink = target && !options.width;
  const minimum = Math.min(64, Math.max(width, height));
  const paint = {...options, background: format === 'jpg' ? options.background || '#ffffff' : options.transparent ? null : options.background};
  while (true) {
    signal.throwIfAborted();
    const canvas = drawImage(image, paint, width, height);
    try {
      async function attempt(quality) {
        signal.throwIfAborted();
        const blob = await encode(canvas, format, quality);
        const result = {blob, width, height, format, quality:format === 'png' ? null : quality};
        if (!smallest || blob.size < smallest.blob.size) smallest = result;
        return result;
      }
      const best = await attempt(options.quality ?? .96);
      if (!target || best.blob.size <= target) return best;
      let low = .42, high = .96;
      const floor = format === 'png' ? best : await attempt(low);
      if (floor.blob.size <= target) {
        let match = floor;
        for (let step = 0; step < 7; step++) {
          const mid = (low + high) / 2;
          const result = await attempt(mid);
          if (result.blob.size <= target) {
            match = result;
            low = mid;
          } else high = mid;
        }
        return match;
      }
      if (!shrink || Math.max(width, height) <= minimum) return smallest;
      // PNG ignores quality. For all formats, estimate the next area from actual bytes.
      const factor = Math.max(minimum / Math.max(width, height), Math.min(.9, Math.sqrt(target / floor.blob.size) * .96));
      const scale = factor * Math.max(width, height) / Math.max(item.width, item.height);
      width = Math.max(1, Math.round(item.width * scale));
      height = Math.max(1, Math.round(item.height * scale));
    } finally {
      canvas.width = 0;
    }
  }
}
