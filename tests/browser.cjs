// Run from the project root. See README for setup. Uses synthetic files only.
const {chromium, firefox, webkit} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {PDFDocument, rgb} = require('pdf-lib');
const JSZip = require('jszip');
const host = process.env.BASE_URL || 'http://127.0.0.1:8000/';
const engine = process.argv[2] || 'chrome';
const mobile = !!process.env.MOBILE;
let browser, page;
const errors = [];
const log = (...args) => console.log('PASS',...args);
const loc = selector => page.locator(selector);
async function tool(id, files) {
  await page.goto(host+'#'+id);
  await loc('form[data-tool="'+id.split('?')[0]+'"] #picker').waitFor({state:'attached'});
  if (files) await upload(files);
}
async function upload(files) {
  await loc('#picker').setInputFiles(files);
  await loc('#busy').waitFor({state:'hidden'});
}
async function processFiles(expectedError) {
  await loc('#process').click();
  await page.waitForSelector('#results:visible, #notice:visible',{timeout:90000});
  if (expectedError) assert.match(await loc('#notice').innerText(),expectedError);
  else assert.ok(await loc('#results').isVisible(), await loc('#notice').textContent());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth),false);
}
async function download(selector='#results a[download]') {
  const [saved] = await Promise.all([page.waitForEvent('download'),loc(selector).first().click({noWaitAfter:true})]);
  assert.equal(await saved.failure(),null);
  return {name:saved.suggestedFilename(),buffer:fs.readFileSync(await saved.path())};
}
async function dimensions(file, format) {
  const data = file.buffer;
  if (format==='jpg') assert.equal(data.readUInt16BE(),0xffd8);
  if (format==='png') assert.equal(data.readUInt32BE(),0x89504e47);
  if (format==='webp') assert.equal(data.toString('ascii',8,12),'WEBP');
  return page.evaluate(async base64=>{
    const image=new Image();
    image.src='data:image/'+(base64.startsWith('/9j')?'jpeg':base64.startsWith('Ukl')?'webp':'png')+';base64,'+base64;
    await image.decode();
    return [image.width,image.height];
  }, data.toString('base64'));
}
async function fixture(format,w,h) {
  const b64 = await page.evaluate(([format,w,h])=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d');
    const bytes=ctx.createImageData(w,h);
    let seed=21;
    for(let i=0;i<bytes.data.length;i+=4) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      bytes.data.set([seed&255,seed>>16&255,seed>>24,255],i);
    }
    ctx.putImageData(bytes,0,0);
    if(w<500)ctx.clearRect(0,0,w/3,h/3);
    return c.toDataURL('image/'+format,.96).split(',')[1];
  },[format,w,h]);
  return {name:'test.'+(format==='jpeg'?'jpg':format),mimeType:'image/'+format,buffer:Buffer.from(b64,'base64')};
}
async function checkImages() {
  const jpg=await fixture('jpeg',2576,1928);
  const png=await fixture('png',966,723);
  const small=await fixture('png',180,120);
  for(const [file,kb,format] of [[jpg,50,'jpg'],[png,100,'png']]) {
    await tool('compress-image',file);
    await loc('#preset').selectOption(String(kb));
    await processFiles();
    const output=await download();
    assert.ok(output.buffer.length<=kb*1024);
    log('compression',file.buffer.length,kb, output.buffer.length,await dimensions(output,format));
  }
  await tool('resize',small);
  await loc('#dimensions').selectOption('200x200');
  await processFiles();
  assert.deepEqual(await dimensions(await download(),'png'),[200,200]);
  await loc('#percent').fill('50');
  await processFiles();
  assert.deepEqual(await dimensions(await download(),'png'),[90,60]);
  log('resize & scale');
  const tinyJPG=await fixture('jpeg',180,120);
  let webp;
  for(const [file,format] of [[small,'jpg'],[tinyJPG,'png'],[small,'webp'],[tinyJPG,'webp']]) {
    await tool('convert',file);
    await loc('#format').selectOption(format);
    await processFiles();
    // Exercise the ZIP fallback for WebP in Playwright Firefox on Windows.
    const archived=engine==='firefox' && format==='webp';
    const output=archived ? (await zipEntries())[0] : await download();
    assert.deepEqual(await dimensions(output,format),[180,120]);
    if(format==='webp') webp={...output,mimeType:'image/webp'};
    log('convert',file.name,format);
  }
  for(const format of ['png','jpg']) {
    await tool('convert',webp);
    await loc('#format').selectOption(format);
    await processFiles();
    assert.deepEqual(await dimensions(await download(),format),[180,120]);
    log('webp to',format);
  }
  await newTab();
  await tool('compress-image',small);
  await loc('#target').fill('-10');
  await processFiles(/positive/);
  await loc('#target').fill('0.001');
  await processFiles();
  assert.match(await loc('#results').innerText(),/Target missed/);
  await loc('#target').fill('1000');
  await processFiles();
  assert.deepEqual((await download()).buffer,small.buffer);
  await loc('[title="Remove file"]').click();
  await processFiles(/Choose a file/);
  await upload({name:'bad.txt',mimeType:'text/plain',buffer:Buffer.from('invalid')});
  assert.match(await loc('#notice').innerText(),/Unsupported/);
  await upload({name:'bad.png',mimeType:'image/png',buffer:Buffer.from('invalid')});
  assert.match(await loc('#notice').innerText(),/corrupted/);
  log('negative, impossible, already small, empty, invalid, corrupted');
  return [tinyJPG,small];
}

async function pdfFixture(name,count) {
  const doc=await PDFDocument.create();
  for(let i=1;i<=count;i++) {
    const page=doc.addPage([200+i*10,300]);
    page.drawText('Chapter '+i,{x:15,y:250,size:15,color:rgb(.15,.3,.7)});
    const stream=doc.context.stream('0 0 1 rg 10 10 10 10 re f\n'.repeat(1000));
    page.node.addContentStream(doc.context.register(stream));
  }
  return {name,mimeType:'application/pdf',buffer:Buffer.from(await doc.save({useObjectStreams:false}))};
}
async function readPdf(result,pages) {
  assert.equal(result.buffer.toString('ascii',0,5),'%PDF-');
  const doc=await PDFDocument.load(result.buffer);
  assert.equal(doc.getPageCount(),pages);
  return doc.getPages().map(p=>Math.round(p.getWidth()));
}
async function zipEntries() {
  const archive=await download('#results button:first-of-type');
  const zip=await JSZip.loadAsync(archive.buffer,{checkCRC32:true});
  return Promise.all(Object.values(zip.files).map(async f=>({name:f.name,buffer:await f.async('nodebuffer')})));
}
async function checkPDFs(samples) {
  const doc=await pdfFixture('sample.pdf',4);
  const extra=await pdfFixture('extra.pdf',1);
  await tool('image-pdf',samples);
  await loc('[title="Move down"]').first().click();
  await loc('#filename').fill('album');
  await loc('#orientation').selectOption('landscape');
  await loc('#paper').selectOption('letter');
  await processFiles();
  const album=await download();
  assert.equal(album.name,'album.pdf');
  assert.deepEqual(await readPdf(album,2),[792,792]);
  log('images to landscape PDF');
  await tool('merge',[doc,extra]);
  await loc('[title="Move up"]').first().click();
  await processFiles();
  assert.deepEqual(await readPdf(await download(),5),[210,210,220,230,240]);
  log('reorder and merge');
  await tool('split',doc);
  await loc('#pages').fill('4-2');
  await processFiles(/Invalid page/);
  await loc('#pages').fill('1,5');
  await processFiles(/Invalid page/);
  await loc('#pages').fill('3-4, 1');
  await processFiles();
  assert.deepEqual(await readPdf(await download(),3),[230,240,210]);
  await loc('#pages').fill('');
  await loc('#separate').check();
  await processFiles();
  const pdfs=await zipEntries();
  assert.equal(pdfs.length,4);
  for(const entry of pdfs)await readPdf(entry,1);
  log('split, invalid ranges, separate ZIP');
  await tool('pdf-image',doc);
  await loc('#pages').fill('1-2,4');
  await loc('#dpi').selectOption('144');
  await processFiles();
  assert.deepEqual(await dimensions(await download(),'jpg'),[420,600]);
  const photos=await zipEntries();
  assert.equal(photos.length,3);
  assert.deepEqual(await dimensions(photos[2],'jpg'),[480,600]);
  await loc('#format').selectOption('png');
  await loc('#pages').fill('');
  await processFiles();
  assert.equal(await loc('#results a[download]').count(),4);
  assert.deepEqual(await dimensions(await download(),'png'),[420,600]);
  log('PDF to JPG/PNG & ZIP');
  await tool('compress-pdf',doc);
  await loc('#target').fill('10');
  await processFiles();
  const packed=await download();
  await readPdf(packed,4);
  assert.ok(packed.buffer.length<10240);
  const retained=await page.evaluate(async data=>{
    const api=await import('./assets/vendor/pdfjs/pdf.min.mjs');
    const task=api.getDocument({data:new Uint8Array(data)});
    const page=await (await task.promise).getPage(1);
    const text=await page.getTextContent();
    await task.destroy();
    return text.items.map(i=>i.str).join(' ');
  },Array.from(packed.buffer));
  assert.match(retained,/Chapter 1/);
  log('PDF optimization',doc.buffer.length,packed.buffer.length,retained);
  await tool('image-pdf',await fixture('png',900,700));
  await processFiles();
  const scan=await download();
  await tool('compress-pdf',{...scan,mimeType:'application/pdf'});
  await loc('#target').fill('100');
  await processFiles();
  assert.match(await loc('#results').innerText(),/Target missed/);
  await loc('#raster').check();
  await processFiles();
  const compressed=await download();
  await readPdf(compressed,1);
  assert.ok(compressed.buffer.length<=102400);
  assert.match(await loc('#results').innerText(),/Image-based copy/);
  log('optional raster',scan.buffer.length,compressed.buffer.length);
  await upload({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7 damaged')});
  assert.match(await loc('#notice').innerText(),/corrupted/);
  if(fs.existsSync('.work/locked.pdf')){
    await upload('.work/locked.pdf');
    assert.match(await loc('#notice').innerText(),/Password/);
    log('password rejected');
  }
  log('corrupt PDF rejected');
}
async function checkMore(samples){
  await tool('passport?custom=1',samples[1]);
  assert.equal(await loc('#dimensions').inputValue(),'custom');
  await loc('#lock').uncheck();
  await loc('#width').fill('0');
  await processFiles(/positive/);
  await loc('#width').fill('160');
  await loc('#height').fill('220');
  await loc('#zoom').fill('130');
  await loc('#x').fill('70');
  await loc('#target').fill('50');
  await processFiles();
  const portrait=await download();
  assert.deepEqual(await dimensions(portrait,'jpg'),[160,220]);
  assert.ok(portrait.buffer.length<=51200);
  log('passport frame');
  const mark=await page.evaluate(()=>{
    const c=document.createElement('canvas');
    c.width=600;c.height=300;
    const ctx=c.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,600,300);
    ctx.fillStyle='black';ctx.fillRect(240,130,120,40);
    return c.toDataURL().split(',')[1];
  });
  await tool('signature?kb=50',{name:'ink.png',mimeType:'image/png',buffer:Buffer.from(mark,'base64')});
  assert.equal(await loc('#target').inputValue(),'50');
  await loc('#format').selectOption('png');
  await processFiles();
  assert.deepEqual(await dimensions(await download(),'png'),[140,60]);
  const ink=await page.evaluate(async()=>{
    const output=document.querySelectorAll('#results img')[1];
    await output.decode();
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');ctx.drawImage(output,0,0);
    return ctx.getImageData(10,30,1,1).data[3];
  });
  assert.ok(ink>240);
  log('signature ink trimmed and exported');
  await tool('bulk',[...samples,samples[1]]);
  await loc('#target').fill('10');
  await processFiles();
  const entries=await zipEntries();
  assert.equal(entries.length,3);
  for(const entry of entries){
    assert.ok(entry.buffer.length<=10240);
    await dimensions(entry,entry.name.split('.').pop());
  }
  await loc('#clear').click();
  assert.equal(await loc('.file-row').count(),0);
  log('bulk compression, duplicate names, ZIP and clear');
}
async function checkInteractions() {
  await tool('convert');
  await page.evaluate(async()=>{
    const canvas=document.createElement('canvas');
    canvas.width=200;canvas.height=100;
    const image=await new Promise(resolve=>canvas.toBlob(resolve));
    const drag=new DataTransfer();
    drag.items.add(new File([image],'<b>test</b>.png',{type:'image/png'}));
    document.getElementById('drop').dispatchEvent(new DragEvent('drop',{dataTransfer:drag,bubbles:true}));
  });
  await loc('.file-row').waitFor();
  assert.equal(await loc('.file-row b').count(),0);
  await loc('#background').fill('#ff0000');
  await processFiles();
  const color=await page.evaluate(async()=>{
    const img=document.querySelectorAll('#results img')[1];
    await img.decode();
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.drawImage(img,0,0);
    return [...ctx.getImageData(5,5,1,1).data];
  });
  assert.ok(color[0]>245 && color[1]<10 && color[2]<10);
  log('drop, untrusted filename, transparent background');
  await tool('bulk',[await fixture('jpeg',720,540),await fixture('png',180,100)]);
  await page.evaluate(()=>{
    document.getElementById('process').click();
    document.getElementById('cancel').click();
  });
  await loc('#notice').waitFor();
  assert.match(await loc('#notice').innerText(),/cancelled/);
  assert.equal(await loc('#results').isVisible(),false);
  assert.ok(await loc('#process').isEnabled());
  log('cancellation');
}
async function newTab() {
  if (page) await page.close();
  page=await browser.newPage({viewport:{width:mobile?375:1366,height:850}});
  page.setDefaultTimeout(45000);
  page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
  page.on('requestfailed',r=>{if(r.url().startsWith('http'))errors.push(r.url()+' '+r.failure()?.errorText);});
  page.on('console',m=>{if(m.type()==='error')console.log('Console',m.text().slice(0,150))});
  page.on('request',r=>{if(r.url().startsWith('http') && (!r.url().startsWith(host)||r.method()!=='GET')) errors.push('Unexpected request '+r.url())});
  await page.goto(host);
  assert.ok(await page.evaluate(()=>window.PDFLib && window.JSZip && window.bootstrap && true),'Check the local web server and library downloads');
}
async function main(){
  browser = engine==='firefox' ? await firefox.launch() : engine==='webkit' ? await webkit.launch() : await chromium.launch({channel:engine});
  console.log(engine,browser.version());
  await newTab();
  const samples=process.env.PDF_ONLY?[await fixture('jpeg',180,120),await fixture('png',180,120)]:await checkImages();
  await newTab();
  await checkPDFs(samples);
  await newTab();
  await checkMore(samples);
  await checkInteractions();
  assert.deepEqual(errors,[]);
  log(engine, mobile?'mobile':'desktop');
}
main().catch(async e=>{
  console.error(e);
  if(page)console.error(await loc('body').innerText().catch(()=>''));process.exitCode=1;
}).finally(()=>browser?.close());
