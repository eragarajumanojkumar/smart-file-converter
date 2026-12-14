import {decodeImage, drawImage, encode, createCanvas, limits, MB, memoryMessage} from './image-tools.js';

const library = new URL('../assets/vendor/pdfjs/', import.meta.url).href;
const maxPages = 150;
const tooMany = 'Use up to '+maxPages+' pages per job.';
const corrupt = 'This PDF is corrupted or unsupported. Try opening and exporting it again.';
const locked = 'Password-protected PDFs cannot be processed. Choose an unlocked copy.';

// Load the renderer only when needed. All worker, font and WASM paths are local.
async function withRenderer(file, signal, action) {
  const pdfjs = await import('../assets/vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = library + 'pdf.worker.min.mjs';
  signal.throwIfAborted();
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl:library+'cmaps/', cMapPacked:true, standardFontDataUrl:library+'standard_fonts/',
    wasmUrl:library+'wasm/', iccUrl:library+'iccs/', isEvalSupported:false, stopAtErrors:true
  });
  try {
    const pdf = await task.promise;
    signal.throwIfAborted();
    return await action(pdf);
  } catch (error) {
    if (error.name === 'PasswordException') throw new Error(locked);
    if (['InvalidPDFException','UnknownErrorException','FormatError'].includes(error.name)) throw new Error(corrupt);
    throw error;
  } finally {
    await task.destroy();
  }
}

async function openPdf(file) {
  let doc;
  try {
    doc = await PDFLib.PDFDocument.load(await file.arrayBuffer(),{updateMetadata:false,throwOnInvalidObject:true});
    if (!doc.getPageCount()) throw new Error();
  } catch (error) {
    throw new Error(/encrypt|password/i.test(error.message) ? locked : corrupt);
  }
  if (doc.getPageCount()>maxPages) throw new Error(tooMany);
  return doc;
}

export async function inspectPdf(file, signal) {
  const doc = await openPdf(file);
  return withRenderer(file, signal, async pdf => {
    if (pdf.numPages !== doc.getPageCount()) throw new Error(corrupt);
    await pdf.getPage(1);
    return {file, pages:pdf.numPages, format:'pdf'};
  });
}

// Preserve the requested order and include overlapping pages only once.
export function pageNumbers(text, total) {
  if (!text) return Array.from({length:total}, (_,i)=>i+1);
  const numbers = new Set();
  const invalid = 'Invalid page range. Choose pages 1 to '+total+' (for example, 1-2, 4).';
  for (const token of text.split(',')) {
    const match = token.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error(invalid);
    const first = Number(match[1]), last = Number(match[2] || first);
    if (first<1 || last>total || last<first) throw new Error(invalid);
    for (let i=first; i<=last; i++) numbers.add(i);
  }
  return [...numbers];
}

async function savePdf(doc,name) {
  const bytes = await doc.save({useObjectStreams:true,updateFieldAppearances:false});
  const blob = new Blob([bytes],{type:'application/pdf'});
  if (!blob.size || blob.size > limits.batchMB*MB) throw new Error(memoryMessage);
  return {blob, name, format:'pdf', pages:doc.getPageCount()};
}

async function join(items, options, signal, progress) {
  if (items.length<2) throw new Error('Choose at least two PDF files to merge.');
  if (items.reduce((n,item)=>n+item.pages,0)>maxPages) throw new Error(tooMany);
  const dest = await PDFLib.PDFDocument.create();
  for (const [index,item] of items.entries()) {
    signal.throwIfAborted();
    const source = await openPdf(item.file);
    const copies = await dest.copyPages(source,source.getPageIndices());
    copies.forEach(page=>dest.addPage(page));
    progress(index+1,items.length,'Merging documents…');
  }
  return [await savePdf(dest,options.name)];
}

async function split(item, options, base, signal, progress) {
  const numbers = pageNumbers(options.pages,item.pages);
  const source = await openPdf(item.file);
  const groups = options.separate ? numbers.map(n=>[n]) : [numbers];
  const outputs = [];
  let size = 0;
  for (const group of groups) {
    signal.throwIfAborted();
    const dest = await PDFLib.PDFDocument.create();
    const copies = await dest.copyPages(source,group.map(n=>n-1));
    copies.forEach(page=>dest.addPage(page));
    const suffix = options.separate ? '-page-'+group[0] : '-selected';
    const output = await savePdf(dest,base+suffix+'.pdf');
    size += output.blob.size;
    if (size > limits.batchMB*MB) throw new Error(memoryMessage);
    outputs.push(output);
    progress(outputs.length,groups.length,'Extracting pages…');
  }
  return outputs;
}

async function photosToPdf(items, options, signal, progress) {
  const dest = await PDFLib.PDFDocument.create();
  let size = 0;
  for (const [index,item] of items.entries()) {
    signal.throwIfAborted();
    const image = await decodeImage(item.file);
    const canvas = drawImage(image,{background:'#fff'},item.width,item.height);
    const blob = await encode(canvas,'jpg',options.quality);
    canvas.width = 0;
    size += blob.size;
    if (size > limits.batchMB*MB) throw new Error(memoryMessage);
    const photo = await dest.embedJpg(await blob.arrayBuffer());
    const m = options.margin;
    let [width,height] = options.paper === 'letter' ? PDFLib.PageSizes.Letter : PDFLib.PageSizes.A4;
    if (options.orientation === 'landscape') [width,height] = [height,width];
    if (options.paper === 'original') [width,height] = [item.width+2*m,item.height+2*m];
    const scaled = photo.scaleToFit(width-2*m,height-2*m);
    const page = dest.addPage([width,height]);
    page.drawImage(photo,{...scaled,x:(width-scaled.width)/2,y:(height-scaled.height)/2});
    progress(index+1,items.length,'Creating PDF pages…');
  }
  return [await savePdf(dest,options.name)];
}

async function render(pdf, number, dpi, format, quality, signal) {
  signal.throwIfAborted();
  const page = await pdf.getPage(number);
  const paper = page.getViewport({scale:1});
  const viewport = page.getViewport({scale:dpi/72});
  const width = Math.ceil(viewport.width), height = Math.ceil(viewport.height);
  const canvas = createCanvas(width,height);
  const task = page.render({canvasContext:canvas.getContext('2d'),viewport,background:'white'});
  const cancel = () => task.cancel();
  signal.addEventListener('abort',cancel,{once:true});
  try {
    await task.promise;
    signal.throwIfAborted();
    const blob = await encode(canvas,format,quality);
    return {blob,format,width,height,paper};
  } finally {
    signal.removeEventListener('abort',cancel);
    canvas.width = 0;
    page.cleanup();
  }
}

async function exportImages(pdf, options, base, signal, progress) {
  const numbers = pageNumbers(options.pages,pdf.numPages);
  const outputs = [];
  let size = 0;
  for (const n of numbers) {
    const output = await render(pdf,n,options.dpi,options.format,.92,signal);
    size += output.blob.size;
    if (size>limits.batchMB*MB) throw new Error(memoryMessage);
    output.name = base+'-page-'+n+'.'+output.format;
    outputs.push(output);
    progress(outputs.length,numbers.length,'Rendering PDF pages…');
  }
  return outputs;
}

// Only deflate plain, unfiltered content streams. Leave existing filters and
// complex dictionaries intact. Object streams may further reduce overhead.
function optimizeStreams(doc) {
  const {PDFRawStream} = PDFLib;
  for (const [ref,stream] of doc.context.enumerateIndirectObjects()) {
    if (!(stream instanceof PDFRawStream) || stream.getContentsSize()<128) continue;
    if (!stream.dict.keys().every(key=>key.toString()==='/Length')) continue;
    const compressed = doc.context.flateStream(stream.getContents());
    if (compressed.getContentsSize()<stream.getContentsSize()) doc.context.assign(ref,compressed);
  }
}

async function rasterCopy(pdf, name, dpi, quality, signal, progress) {
  const doc = await PDFLib.PDFDocument.create();
  let size = 0;
  for (let n=1;n<=pdf.numPages;n++) {
    const image = await render(pdf,n,dpi,'jpg',quality,signal);
    size += image.blob.size;
    if (size > limits.batchMB*MB) throw new Error(memoryMessage);
    const photo = await doc.embedJpg(await image.blob.arrayBuffer());
    const {width,height} = image.paper;
    doc.addPage([width,height]).drawImage(photo,{x:0,y:0,width,height});
    progress(n,pdf.numPages,'Creating image copy at '+dpi+' DPI…');
  }
  const output = await savePdf(doc,name);
  output.note = 'Image-based copy at '+dpi+' DPI. Check readability and keep your original PDF.';
  return output;
}

async function compressPdf(item, options, name, signal, progress) {
  let best = {blob:item.file,name,pages:item.pages,format:'pdf',unchanged:true};
  if (best.blob.size <= options.target) return best;
  const doc = await openPdf(item.file);
  optimizeStreams(doc);
  const structural = await savePdf(doc,name);
  if (structural.blob.size < best.blob.size) {
    best = structural;
    best.note = 'Optimized PDF structure. Pages were not turned into images.';
  }
  if (best.blob.size <= options.target || !options.raster) return best;

  // This pass is explicitly opt-in. Work on one page at a time.
  const passes = {high:[[180,.9],[144,.82]],balanced:[[144,.8],[108,.68],[86,.57]],
    maximum:[[96,.65],[72,.5],[54,.38]],custom:[[160,.86],[120,.74],[96,.6],[72,.48],[54,.38]]};
  return withRenderer(item.file,signal,async pdf => {
    for (const [dpi,quality] of passes[options.level]) {
      signal.throwIfAborted();
      const candidate = await rasterCopy(pdf,name,dpi,quality,signal,progress);
      if (candidate.blob.size < best.blob.size) best = candidate;
      if (best.blob.size <= options.target) break;
    }
    return best;
  });
}

export async function processPdf(id, items, options, signal, progress) {
  const item = items[0];
  const base = item.file.name.replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|]/g,'_').slice(0,120);
  if (id === 'image-pdf') return photosToPdf(items,options,signal,progress);
  if (id === 'merge') return join(items,options,signal,progress);
  if (id === 'split') return split(item,options,base,signal,progress);
  if (id === 'pdf-image') return withRenderer(item.file,signal,pdf=>exportImages(pdf,options,base,signal,progress));
  const output = await compressPdf(item,options,base+'-compressed.pdf',signal,progress);
  output.original = item;
  return [output];
}
