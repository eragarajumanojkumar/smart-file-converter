import {createEditor, bindSettings, readOptions} from './editor.js';
import {inspectPdf, processPdf} from './pdf-tools.js';
import {validateFile, inspectImage, processImage, limits, KB, MB, memoryMessage} from './image-tools.js';

// Navigation is hash based so every tool can be bookmarked on a static host.
const $ = id => document.getElementById(id);
const cards = [...document.querySelectorAll('#cards .col')];
const filters = document.querySelectorAll('[data-filter]');
const originalTitle = document.title;
$('year').textContent = new Date().getFullYear();

function filterTools(category) {
  for (const button of filters) {
    button.setAttribute('aria-pressed', button.dataset.filter === category);
  }
  for (const card of cards) {
    card.hidden = category !== 'all' && !card.dataset.category.includes(category);
  }
}
filters.forEach(button => button.onclick = () => filterTools(button.dataset.filter));

let closeEditor;
function navigate() {
  if (location.hash === '#content') return;
  closeEditor?.();
  closeEditor = null;
  $('editor').replaceChildren();
  const [id, query] = location.hash.slice(1).split('?');
  const selected = cards.find(card => card.querySelector('a').hash === '#' + id);
  const category = id === 'image-tools' ? 'image' : id === 'pdf-tools' ? 'pdf' : null;
  $('workspace').hidden = !selected;
  $('home').hidden = $('info').hidden = !!selected;
  document.title = originalTitle;
  document.querySelectorAll('.nav-link').forEach(link => {
    const active = link.hash === '#' + (id || 'home');
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (selected) {
    openTool(id, selected, new URLSearchParams(query));
  } else if (category || id === 'tools') {
    filterTools(category || 'all');
    $('tools').scrollIntoView();
    return;
  } else if (['about','privacy','contact','terms','government','content'].includes(id)) {
    $(id).scrollIntoView();
    return;
  }
  window.scrollTo({top: 0, behavior: 'instant'});
}

document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  bootstrap.Collapse.getInstance($('navigation'))?.hide();
  if (link.hash === location.hash && !$('home').hidden) navigate();
});
window.addEventListener('hashchange', navigate);
window.addEventListener('pagehide', event => { if (!event.persisted) closeEditor?.(); });

function bytes(size) {
  if (size < KB) return size + ' bytes';
  const unit = size < MB ? KB : MB;
  return Number((size / unit).toFixed(2)) + (unit === KB ? ' KB' : ' MB');
}
function stem(name) {
  return name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim().slice(0,120) || 'file';
}
function detail(item) {
  const shape = item.pages ? item.pages+' page'+(item.pages === 1 ? '' : 's') : item.width+' × '+item.height+' px';
  return [bytes(item.file?.size ?? item.blob.size), shape, item.format.toUpperCase()].join(' · ');
}
function element(tag, classes, text) {
  const node = document.createElement(tag);
  node.className = classes;
  if (text !== undefined) node.textContent = text;
  return node;
}
function button(label, classes, action, icon) {
  const node = element('button','btn ' + classes, icon ? '' : label);
  node.type = 'button';
  node.onclick = action;
  if (icon) {
    node.title = label;
    node.setAttribute('aria-label',label);
    node.append(element('i','bi bi-'+icon));
  }
  return node;
}
function showMessage(text, kind='danger') {
  $('notice').className = 'alert mt-3 alert-'+kind;
  $('notice').textContent = text;
  $('notice').hidden = !text;
  if (text) $('notice').focus();
}

// An editor owns its files, generated URLs and active job. Leaving it releases all three.
function openTool(id, card, query) {
  const pdf = ['merge','split','pdf-image','compress-pdf'].includes(id);
  const multiple = ['merge','bulk','image-pdf'].includes(id);
  const items = [];
  const resultUrls = [];
  let controller, disposed = false;
  createEditor(id,card,query,pdf,multiple);

  function invalidate() {
    resultUrls.splice(0).forEach(url => URL.revokeObjectURL(url));
    $('results').replaceChildren();
    $('results').hidden = true;
    showMessage('');
  }
  function remove(index) {
    const [entry] = items.splice(index,1);
    if (entry?.url) URL.revokeObjectURL(entry.url);
  }
  closeEditor = () => {
    disposed = true;
    controller?.abort();
    while (items.length) remove(0);
    invalidate();
  };

  const filesChanged = bindSettings(id,items,invalidate);
  function refreshList() {
    invalidate();
    $('files').replaceChildren();
    $('clear').hidden = !multiple || !items.length;
    $('choose').textContent = items.length ? (multiple ? 'Add files' : 'Replace file') : (multiple ? 'Choose files' : 'Choose file');
    $('drop').classList.toggle('compact', !!items.length);
    items.forEach((item,index) => {
      const row = element('div','file-row d-flex align-items-center flex-wrap gap-2 mt-3');
      if (item.url) {
        const thumb = element('img',multiple ? 'thumb' : 'original');
        thumb.src = item.url;
        thumb.alt = 'Original preview of ' + item.file.name;
        row.append(thumb);
      } else row.append(element('i','bi bi-file-earmark-pdf-fill text-danger fs-3'));
      const summary = element('div','file-info');
      summary.append(element('strong','d-block',item.file.name),element('small','text-secondary',detail(item)));
      row.append(summary);
      const actions = element('div','ms-auto d-flex gap-1');
      function move(direction) {
        items.splice(index,1);
        items.splice(index+direction,0,item);
        refreshList();
      }
      if (multiple && index > 0) actions.append(button('Move up','btn-light',()=>move(-1),'arrow-up'));
      if (multiple && index < items.length-1) actions.append(button('Move down','btn-light',()=>move(1),'arrow-down'));
      actions.append(button('Remove file','btn-light text-danger',()=>{remove(index);refreshList();},'trash'));
      row.append(actions);
      $('files').append(row);
    });
    filesChanged();
  }

  function progress(done,total,label) {
    if (disposed) return;
    $('message').textContent = label;
    $('progress').hidden = total <= 1;
    $('progress').max = total || 1;
    $('progress').value = done;
  }
  async function run(label, task) {
    if (controller || disposed) return;
    controller = new AbortController();
    const signal = controller.signal;
    $('inputs').disabled = true;
    $('results').inert = true;
    $('busy').hidden = false;
    $('cancel').onclick = () => {
      controller.abort();
      $('message').textContent = 'Stopping after this step…';
    };
    progress(0,0,label);
    try {
      await task(signal);
    } catch (error) {
      if (disposed) return;
      if (signal.aborted || error.name === 'AbortError') showMessage('Processing cancelled.','info');
      else showMessage(error instanceof RangeError ? memoryMessage : (error.message || 'Could not process this file. Try a smaller file.'));
    } finally {
      controller = null;
      if (!disposed) {
        $('inputs').disabled = false;
        $('results').inert = false;
        $('busy').hidden = true;
      }
    }
  }

  function addFiles(files) {
    if (controller || disposed) return;
    invalidate();
    run('Checking files…',async signal => {
      if (!files.length) throw new Error('Choose a file first.');
      if (!multiple && files.length > 1) throw new Error('Choose one file for this tool.');
      const batch = multiple ? [...items.map(item=>item.file), ...files] : files;
      if (batch.length > limits.files || batch.reduce((n,f)=>n+f.size,0) > limits.batchMB*MB) {
        throw new Error('Use at most '+limits.files+' files and '+limits.batchMB+' MB per batch.');
      }
      const loaded = [];
      for (const file of files) {
        const format = await validateFile(file,pdf);
        const item = pdf ? await inspectPdf(file,signal) : await inspectImage(file,format,id === 'signature');
        signal.throwIfAborted();
        loaded.push(item);
        progress(loaded.length,files.length,'Checking files…');
      }
      if (!multiple) remove(0);
      for (const item of loaded) {
        if (item.thumbnail) item.url = URL.createObjectURL(item.thumbnail);
        items.push(item);
      }
      refreshList();
    });
  }
  $('choose').onclick = () => $('picker').click();
  $('picker').onchange = event => {
    addFiles([...event.target.files]);
    event.target.value = '';
  };
  $('drop').ondragover = event => {
    event.preventDefault();
    $('drop').classList.add('dragging');
  };
  $('drop').ondragleave = () => $('drop').classList.remove('dragging');
  $('drop').ondrop = event => {
    event.preventDefault();
    $('drop').classList.remove('dragging');
    addFiles([...event.dataTransfer.files]);
  };
  $('clear').onclick = () => {
    while (items.length) remove(0);
    refreshList();
  };
  refreshList();

  function resultURL(blob) {
    const url = URL.createObjectURL(blob);
    resultUrls.push(url);
    return url;
  }
  function downloadLink(url,name) {
    const link = element('a','btn btn-primary','Download');
    link.prepend(element('i','bi bi-download'));
    link.href = url;
    link.download = name;
    link.setAttribute('aria-label','Download '+name);
    return link;
  }
  function showResults(outputs, options) {
    const results = $('results');
    results.append(element('h2','h4','Results'));
    const used = new Set();
    for (const output of outputs) {
      const item = output.original;
      let suffix = 2;
      const base = stem(output.name);
      while (used.has(output.name.toLowerCase())) {
        output.name = base+'-'+suffix+'.'+output.format;
        suffix++;
      }
      used.add(output.name.toLowerCase());
      const section = element('div','border-top py-3');
      const url = resultURL(output.blob);
      if (output.format !== 'pdf') {
        const images = element('div','d-flex flex-wrap gap-3 mb-3');
        function picture(src,label) {
          const figure = element('figure','m-0');
          const img = element('img','original');
          img.src = src;
          img.alt = label;
          img.loading = 'lazy';
          figure.append(img,element('figcaption','text-center mt-1 small',label));
          images.append(figure);
        }
        if (item?.url) picture(item.url,'Original');
        picture(url,'Result');
        section.append(images);
      }
      section.append(element('h3','h6 text-break',output.name));
      if (item) {
        const percent = (item.file.size-output.blob.size) / item.file.size * 100;
        section.append(element('p','mb-1 small','Original · '+detail(item)));
        if (options.target) section.append(element('p','mb-1 small','Size reduction · '+percent.toFixed(1)+'%'));
      }
      const stats = element('p','mb-2 fw-semibold',detail(output));
      stats.title = output.blob.size+' bytes';
      section.append(stats);
      if (output.quality) section.append(element('p','small mb-2','Quality setting · '+Math.round(output.quality*100)+'%'));
      else if (output.format === 'png') section.append(element('p','small mb-2','PNG · lossless encoding at the output dimensions'));
      if (options.target) {
        const met = output.blob.size <= options.target;
        let message = met ? 'Within target' : 'Target missed';
        message += ' ('+bytes(options.target)+'). Actual size: '+output.blob.size.toLocaleString()+' bytes. ';
        if (!met) {
          message += 'This is the smallest result found within the current limits. ';
          message += id === 'compress-pdf' && !options.raster
            ? 'Try a larger target or review the image mode warning before using it for scans.'
            : 'Try a larger target or smaller dimensions.';
        }
        if (output.unchanged) message += met ? 'The original already fits. No compression was needed.' : 'The original was the smallest file.';
        section.append(element('div','alert py-2 alert-'+(met ? 'success' : 'warning'),message));
      }
      if (output.note) section.append(element('p','small',output.note));
      section.append(downloadLink(url,output.name));
      results.append(section);
    }
    const actions = element('div','d-flex flex-wrap gap-2 pt-3 border-top');
    if (outputs.length > 1 || id === 'bulk' || id === 'pdf-image' || options.separate || outputs[0].format === 'webp') {
      const label = outputs.length > 1 ? 'Download all as ZIP' : 'Download as ZIP';
      actions.append(button(label,'btn-primary',event=>zipFiles(outputs,event.currentTarget)));
    }
    actions.append(button(options.target ? 'Compress Again' : 'Edit settings','btn-outline-primary',()=>{
      invalidate();
      $('settings').scrollIntoView({block:'center'});
    }));
    actions.append(button(multiple ? 'Choose new files' : pdf ? 'Upload New PDF' : 'Upload New Image','btn-outline-secondary',()=>$('picker').click()));
    results.append(actions,element('p','small mt-3 mb-0','If a download does not start, check your browser’s download settings and available storage.'));
    results.hidden = false;
    results.inert = false;
    results.focus({preventScroll:true});
    results.scrollIntoView({block:'start'});
  }

  function zipFiles(outputs,trigger) {
    run('Creating ZIP…',async signal => {
      if (!window.JSZip) throw new Error('Could not load ZIP support. Download individual files or reload the page.');
      const zip = new JSZip();
      outputs.forEach(file => zip.file(file.name,file.blob));
      const blob = await zip.generateAsync({type:'blob'},status => {
        if (!signal.aborted) progress(status.percent,100,'Creating ZIP…');
      });
      signal.throwIfAborted();
      const link = downloadLink(resultURL(blob),id+'.zip');
      $('results').inert = false;
      link.textContent = 'Download ZIP';
      trigger.replaceWith(link);
      link.click();
    });
  }

  $('toolForm').onsubmit = event => {
    event.preventDefault();
    if (controller) return;
    invalidate();
    run('Processing locally…',async signal => {
      if (!items.length) throw new Error('Choose a file before processing.');
      const options = readOptions(id,items[0]);
      let outputs = [];
      if (pdf || id === 'image-pdf') {
        if (!window.PDFLib) throw new Error('The PDF library could not load. Check the connection and reload the page.');
        outputs = await processPdf(id,items,options,signal,progress);
      } else {
        const suffix = {resize:'resized',convert:'converted',passport:'passport',signature:'signature'}[id] || 'compressed';
        let totalSize = 0;
        for (const item of items) {
          const output = await processImage(item,options,signal);
          totalSize += output.blob.size;
          if (totalSize > limits.batchMB*MB) throw new Error(memoryMessage);
          output.name = stem(item.file.name)+'-'+suffix+'.'+output.format;
          output.original = item;
          outputs.push(output);
          progress(outputs.length,items.length,'Processing images…');
        }
      }
      signal.throwIfAborted();
      showResults(outputs,options);
    });
  };
}
// Shortcuts can be bookmarked. Files never go in the URL.
function addShortcut(label, destination) {
  const link = element('a','btn btn-light bg-white border',label);
  link.href = '#' + destination;
  $('shortcuts').append(link);
}
for (const kb of [20,50,100]) addShortcut('Photo under '+kb+' KB','compress-image?kb='+kb);
for (const kb of [20,50]) addShortcut('Signature under '+kb+' KB','signature?kb='+kb);
for (const kb of [200,500,1024]) addShortcut('PDF under '+bytes(kb*KB),'compress-pdf?kb='+kb);
addShortcut('Custom photo dimensions','passport?custom=1');
navigate();
