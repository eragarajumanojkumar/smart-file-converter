import {KB, MB, limits, checkDimensions, decodeImage, drawImage} from './image-tools.js';

const $ = id => document.getElementById(id);
const value = id => $(id)?.value;
const number = id => Number(value(id));
const checked = id => $(id)?.checked;
const sized = ['resize','passport','signature'];
const targeted = ['compress-image','compress-pdf','passport','signature','bulk'];
const dimensions = ['100x100','200x200','300x300','500x500','720x720','1080x1080','1920x1080'];
const photoSizes = ['350x450','413x531','600x600','200x230'];

// These templates use only fixed application labels. File names go through textContent.
function select(id, label, choices) {
  const options = Object.entries(choices).map(([key,text]) => `<option value="${key}">${text}</option>`).join('');
  return `<div class="mb-3" id="${id}Group"><label class="form-label" for="${id}">${label}</label><select id="${id}" class="form-select">${options}</select></div>`;
}
function check(id, label, on = false) {
  return `<div class="form-check mb-3"><input class="form-check-input" type="checkbox" id="${id}" ${on ? 'checked' : ''}><label class="form-check-label" for="${id}">${label}</label></div>`;
}
function field(id, label, type = 'number', attrs = '') {
  return `<div class="mb-3" id="${id}Group"><label class="form-label" for="${id}">${label}</label><input id="${id}" type="${type}" class="form-control" ${attrs}></div>`;
}
function sizeControls(pdf) {
  const sizes = pdf ? [100,200,300,500,1024,2048,5120] : [10,20,30,50,100,150,200,300,500,1024,2048];
  const presets = Object.fromEntries(sizes.map(n => [n,n < 1024 ? n+' KB' : (n/1024)+' MB']));
  return select('preset','Target preset',{...presets,custom:'Custom size'}) +
    `<label class="form-label" for="target">Maximum file size</label>
    <div class="input-group"><input type="number" id="target" min="0.001" step="any" class="form-control">
    <select id="unit" aria-label="Size unit" class="form-select"><option>KB</option><option>MB</option></select></div>
    <p class="small mt-2 mb-3">1 KB = 1,024 bytes · 1 MB = 1,024 KB</p>`;
}

function frameControls(id) {
  const sizes = id === 'passport' ? photoSizes : id === 'signature' ? ['140x60','300x100','400x150'] : dimensions;
  const presets = Object.fromEntries(sizes.map(s => [s, s.replace('x', ' × ') + ' px']));
  return (id !== 'resize' ? '<p class="small">These sizes are examples. Check the exact requirements in your application notice.</p>' : '') +
    select('dimensions','Dimensions',{custom:'Custom dimensions', ...presets}) +
    `<div class="row gx-3"><div class="col-6">${field('width','Width (px)','number','min="1"')}</div><div class="col-6">${field('height','Height (px)','number','min="1"')}</div></div>` +
    check('lock','Maintain aspect ratio', true) +
    (id === 'resize' ? field('percent','Scale original (%)','number','value="100" step="any" min="0.01"') : '') +
    select('fit','Frame image', {fit:'Fit entire image with padding',crop:'Crop to fill'}) +
    `<div id="position" hidden>
       ${field('zoom','Crop zoom','range','min="100" max="300" value="100"')}
       ${field('x','Horizontal position','range','min="0" max="100" value="50"')}
       ${field('y','Vertical position','range','min="0" max="100" value="50"')}
    </div>`;
}

function optionsPanel(id) {
  let html = '';
  if (id === 'compress-pdf') {
    html += select('level','Compression level',{balanced:'Balanced compression',high:'High quality',maximum:'Maximum compression',custom:'Custom target size'});
    html += '<p class="small">First we optimize the PDF structure, keeping text. Editing can invalidate digital signatures. Levels change the optional image pass.</p>';
    html += check('raster','Allow image-based compression if needed');
    html += '<div class="alert alert-warning small">Image mode can reduce quality and remove searchable or selectable text, links, forms and annotations. Digital signatures may become invalid.</div>';
  }
  if (id === 'image-pdf') {
    html += select('paper','Page size',{a4:'A4',letter:'Letter',original:'Fit to image size'});
    html += select('orientation','Orientation',{portrait:'Portrait',landscape:'Landscape'});
    html += select('margin','Margin',{'0':'None','18':'Small (¼ inch)','36':'Medium (½ inch)','72':'Large (1 inch)'});
  }
  if (['merge','image-pdf'].includes(id)) {
    const name = id === 'merge' ? 'merged' : 'photos';
    html += field('filename','PDF filename','text','maxlength="100" value="'+name+'.pdf"');
  }
  if (id === 'split') html += check('separate','Save each page as a separate PDF');
  if (['pdf-image','split'].includes(id)) {
    html += field('pages','Pages (leave blank for all)','text','placeholder="1-3, 5, 8-10" maxlength="800"');
  }
  if (id === 'pdf-image') {
    html += select('format','Output format',{jpg:'JPG',png:'PNG'});
    html += select('dpi','Resolution',{'72':'72 DPI','144':'144 DPI','200':'200 DPI','300':'300 DPI'});
  }
  if (id === 'signature') html += check('trim', 'Trim white space', true);
  if (sized.includes(id)) html += frameControls(id);
  if (targeted.includes(id)) html += sizeControls(id === 'compress-pdf');
  if (['compress-image','resize','convert','passport','signature','bulk'].includes(id)) {
    const formats = {jpg:'JPG',png:'PNG'};
    if (id !== 'signature') formats.webp = 'WebP';
    const keep = ['compress-image','resize','bulk'].includes(id);
    html += select('format','Output format',keep ? {'':'Same as original',...formats} : formats);
    html += field('background','Background for transparent areas','color','value="#ffffff"');
    html += '<p id="pngHint" class="small" hidden>PNG quality is lossless. Reducing file size may require smaller dimensions.</p>';
  }
  if (['convert','resize','image-pdf'].includes(id)) {
    html += select('quality','Image quality',{'0.95':'High (95%)','0.82':'Balanced (82%)','0.65':'Smaller file (65%)'});
  }
  return html;
}

export function createEditor(id, card, query, pdf, multiple) {
  const title = card.querySelector('h3').textContent;
  const icon = card.querySelector('.tile').cloneNode();
  const type = pdf ? 'PDF' : 'image';
  const accept = pdf ? '.pdf,application/pdf' : '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';
  const action = {passport:'Create Photo',signature:'Resize Signature',bulk:'Compress Images','image-pdf':'Create PDF','pdf-image':'Convert Pages'}[id] || title;
  document.title = title + ' | Smart File Converter';
  $('editor').innerHTML = `
    <div class="d-flex gap-3 align-items-center mt-4 mb-2" id="toolTitle"><h1 tabindex="-1" class="mb-0 fs-2">${title}</h1></div>
    <p class="mb-4">${card.querySelector('p').textContent}</p>
    <form id="toolForm" data-tool="${id}" novalidate>
      <fieldset id="inputs">
        <div class="row g-4 align-items-start">
          <div class="col-lg-7">
            <div class="card p-3 p-sm-4">
              <input type="file" id="picker" hidden accept="${accept}" ${multiple ? 'multiple' : ''}>
              <div id="drop" class="text-center rounded-4">
                <i class="bi bi-cloud-arrow-up accent display-5"></i>
                <h2 class="h5 mt-2" id="dropTitle">Drop ${multiple ? type+' files' : (pdf ? 'a PDF' : 'an image')} here</h2>
                <p class="small">${pdf ? 'PDF' : 'JPG, PNG or WebP'} · Up to ${pdf ? limits.pdfMB : limits.imageMB} MB ${multiple ? 'each' : ''}</p>
                <button id="choose" type="button" class="btn btn-primary"></button>
              </div>
              <div id="files"></div>
              <button id="clear" type="button" class="btn btn-outline-secondary mt-3" hidden>Clear all files</button>
              <div id="preview" class="text-center mt-3" hidden><h2 class="h6">Frame preview</h2><div id="frame"></div></div>
              <p class="small mb-0 mt-3 text-center"><i class="bi bi-shield-check text-success me-1"></i> Files stay on your device</p>
            </div>
          </div>
          <div class="col-lg-5">
            <div class="card p-3 p-sm-4">
              <h2 class="h5 mb-3">Settings</h2>
              <div id="settings">${optionsPanel(id)}</div>
              <button class="btn btn-primary w-100" id="process">${action} <i class="bi bi-arrow-right"></i></button>
            </div>
          </div>
        </div>
      </fieldset>
    </form>
    <div id="busy" class="card p-3 mt-3" hidden role="status">
      <div class="d-flex align-items-center gap-2 flex-wrap">
        <span class="spinner-border spinner-border-sm accent"></span><span id="message"></span>
        <button class="btn btn-outline-secondary ms-auto" id="cancel">Cancel</button>
      </div>
      <progress class="w-100 mt-2" id="progress" aria-label="Completed work" hidden></progress>
    </div>
    <div id="notice" class="alert mt-3" role="alert" hidden tabindex="-1"></div>
    <section id="results" hidden class="mt-4 card p-3 p-sm-4" tabindex="-1" aria-label="Results"></section>`;
  $('toolTitle').prepend(icon);
  $('toolTitle').querySelector('h1').focus({preventScroll:true});
  if ($('target')) {
    const kb = Number(query.get('kb')) || (pdf ? 500 : id === 'signature' ? 20 : id === 'passport' ? 50 : 100);
    $('preset').value = kb;
    if (!$('preset').value) $('preset').value = 'custom';
    setTarget(kb);
    if (pdf && query.has('kb')) $('level').value = 'custom';
  }
  if (sized.includes(id) && id !== 'resize') {
    $('dimensions').selectedIndex = 1;
    $('fit').value = id === 'passport' ? 'crop' : 'fit';
    applyDimensions();
    if (query.has('custom')) $('dimensions').value = 'custom';
  }
}
function setTarget(kb) {
  $('target').value = kb >= 1024 ? kb/1024 : kb;
  $('unit').value = kb >= 1024 ? 'MB' : 'KB';
}
function applyDimensions() {
  if (value('dimensions') === 'custom') return;
  const [width, height] = value('dimensions').split('x');
  $('width').value = width;
  $('height').value = height;
  if ($('percent')) $('percent').value = '';
}

export function readOptions(id, item) {
  const options = {format:value('format'), quality:number('quality') || undefined};
  if (id === 'compress-pdf') Object.assign(options,{level:value('level'),raster:checked('raster')});
  if (id === 'image-pdf') Object.assign(options,{paper:value('paper'),orientation:value('orientation'),margin:number('margin')});
  if ($('filename')) {
    const name = value('filename').trim().replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|]/g,'_').trim();
    if (!name) throw new Error('Enter a filename for your PDF.');
    options.name = name+'.pdf';
  }
  if ($('pages')) Object.assign(options,{pages:value('pages').trim(),separate:checked('separate'),dpi:number('dpi')});
  if ($('target')) {
    const target = Math.floor(number('target') * (value('unit') === 'KB' ? KB : MB));
    if (target < 1 || !Number.isSafeInteger(target)) throw new Error('Enter a positive target size of at least one byte.');
    options.target = target;
  }
  if ($('background') && !$('backgroundGroup').hidden) options.background = value('background');
  if (id === 'bulk' && !options.format) options.transparent = true;
  if (sized.includes(id)) {
    options.width = number('width');
    options.height = number('height');
    checkDimensions(options.width, options.height);
    Object.assign(options, {fit:value('fit'), x:number('x')/100, y:number('y')/100, zoom:number('zoom')/100});
    if (checked('trim')) options.source = item.trimmed;
  }
  if (id === 'convert' && item.format === options.format) throw new Error('Select a different output format to convert this image.');
  return options;
}

// Keep the width/height linked to the current frame ratio, including after a preset.
export function bindSettings(id, items, invalidate) {
  let ratio = number('width')/number('height') || 1;
  let previewId = 0;
  const editor = $('toolForm');
  async function preview() {
    if (!$('frame')) return;
    const serial = ++previewId;
    $('preview').hidden = true;
    if (!items[0]) return;
    try {
      const opts = readOptions(id,items[0]);
      const image = await decodeImage(items[0].thumbnail);
      if (serial !== previewId || !editor.isConnected) return;
      const scale = Math.min(1, 640 / Math.max(opts.width,opts.height));
      if ((opts.format || items[0].format) === 'jpg') opts.background ||= '#ffffff';
      const canvas = drawImage(image,opts,Math.max(1,Math.round(opts.width*scale)),Math.max(1,Math.round(opts.height*scale)));
      $('frame').replaceChildren(canvas);
      $('preview').hidden = false;
    } catch { /* Invalid entries are explained on submit. */ }
  }
  function refresh() {
    if ($('background')) {
      const format = value('format') || (id === 'bulk' ? '' : items[0]?.format);
      $('backgroundGroup').hidden = format !== 'jpg' && id !== 'passport' && !(id === 'bulk' && !format);
      $('pngHint').hidden = format !== 'png' || !$('target');
      if ($('qualityGroup')) $('qualityGroup').hidden = format === 'png';
    }
    if ($('position')) $('position').hidden = value('fit') !== 'crop';
    preview();
  }
  $('settings').oninput = event => {
    invalidate();
    const key = event.target.id;
    if ($('level') && ['target','unit','preset'].includes(key)) $('level').value = 'custom';
    if (key === 'level' && value('level') !== 'custom') {
      const kb = {high:2048,balanced:500,maximum:100}[value('level')];
      $('preset').value = kb;
      setTarget(kb);
    }
    if (key === 'level' && value('level') === 'custom') {
      $('preset').value = 'custom';
      $('target').select();
    }
    if (key === 'paper') $('orientationGroup').hidden = value('paper') === 'original';
    if (key === 'preset') {
      if (value('preset') !== 'custom') setTarget(number('preset'));
      else $('target').select();
    }
    if (['target','unit'].includes(key)) $('preset').value = 'custom';
    if (key === 'dimensions') applyDimensions();
    if (key === 'percent' && items[0]) {
      $('width').value = Math.round(items[0].width * number('percent')/100);
      $('height').value = Math.round(items[0].height * number('percent')/100);
      $('dimensions').value = 'custom';
    }
    if (key === 'width' || key === 'height') {
      $('dimensions').value = 'custom';
      if ($('percent')) $('percent').value = '';
      if (checked('lock') && number(key)>0) {
        if (key === 'width') $('height').value = Math.max(1,Math.round(number(key)/ratio));
        else $('width').value = Math.max(1,Math.round(number(key)*ratio));
      }
    }
    if (['dimensions','lock','percent'].includes(key)) ratio = number('width')/number('height') || 1;
    refresh();
  };
  refresh();
  return function filesChanged() {
    const item = items[0];
    if (id === 'resize' && item) {
      $('dimensions').value = 'custom';
      $('width').value = item.width;
      $('height').value = item.height;
      $('percent').value = 100;
      ratio = item.width/item.height;
    }
    if (id === 'convert' && item && value('format') === item.format) $('format').value = item.format === 'jpg' ? 'png' : 'jpg';
    refresh();
  };
}
