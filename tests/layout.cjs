// Check every route at all requested widths and audit representative pages.
const {chromium} = require('playwright');
const {AxeBuilder}=require('@axe-core/playwright');
const assert=require('node:assert/strict');
const host=process.env.BASE_URL || 'http://127.0.0.1:8000/';
let browser;
async function main() {
  browser=await chromium.launch({channel:'chrome'});
  const context=await browser.newContext();
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(host);
  await page.evaluate(()=>document.fonts.ready);
  const routes=await page.locator('#cards a').evaluateAll(links=>links.map(a=>a.hash));
  assert.equal(routes.length,11);
  for(const width of [320,375,425,768,1024,1440,1920]){
    await page.setViewportSize({width,height:820});
    for(const route of ['#home',...routes]){
      await page.goto(host+route);
      await page.waitForSelector(route==='#home'?'#home':'#toolForm');
      const overflow=await page.evaluate(()=>[...document.querySelectorAll('body,header,main,.card,.btn,.navbar-brand,h1,h2,.form-select')].filter(e=>e.scrollWidth>e.clientWidth+2 && e.clientWidth).map(e=>[e.tagName,e.className,e.scrollWidth,e.clientWidth]));
      if(overflow.length)errors.push([width,route,overflow]);
    }
    await page.goto(host+'#home');
    if(width<992)await page.click('.navbar-toggler');
    await page.locator('button.dropdown-toggle').first().click();
    await page.locator('a.dropdown-item[href="#resize"]').first().click();
    await page.waitForSelector('#width');
    await page.waitForSelector('#navigation.collapsing',{state:'hidden'});
    await page.click('#workspace > a');
    await page.click('[data-filter=pdf]');
    assert.equal(await page.locator('#cards .col:visible').count(),5);
    await page.click('[data-filter=image]');
    assert.equal(await page.locator('#cards .col:visible').count(),7);
    await page.click('[data-filter=all]');
    assert.equal(await page.locator('#cards .col:visible').count(),11);
    console.log(width,'navigation and layout checked');
  }
  const links=await page.locator('#shortcuts a').evaluateAll(links=>links.map(a=>a.hash));
  assert.equal(links.length,9);
  for(const hash of links){
    await page.goto(host+hash);
    await page.waitForSelector('#target');
    const kb=Number(hash.split('kb=')[1]);
    if(kb)assert.equal(Number(await page.inputValue('#target'))*((await page.inputValue('#unit'))==='MB'?1024:1),kb);
  }
  for(const hash of ['#home','#compress-image','#compress-pdf','#passport','#split']){
    await page.goto(host+hash);
    const scan=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    for(const item of scan.violations)errors.push([hash,item.id,item.nodes.slice(0,3).map(node=>node.target+' '+node.failureSummary)]);
  }
  console.log(JSON.stringify(errors,null,2));
  assert.equal(errors.length,0);
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>browser?.close());
