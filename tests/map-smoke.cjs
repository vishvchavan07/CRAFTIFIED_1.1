const {chromium,webkit}=require('@playwright/test');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||5000)+'/';
(async()=>{
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{});
  try{
   for(const width of (engine===chromium?[1320,320]:[390])){
    const page=await browser.newPage({viewport:{width,height:850},hasTouch:width<500,isMobile:width<500,reducedMotion:width===320?'reduce':'no-preference'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(6500);
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base);
    const map=page.locator('[data-view=map]');
    await map.click();
    const road=page.locator('.district-road');
    const shops=road.locator('a');
    assert.equal(await shops.count(),11);
    const current=road.locator('[aria-current] span');
    const slider=page.locator('.map-route input');
    for(let i=0;i<11;i++){
      await slider.evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input'));},i);
      assert.equal(await current.textContent(),await shops.nth(i).locator('span').textContent());
      assert(await shops.nth(i).evaluate(el=>{
        const r=el.getBoundingClientRect(),p=el.parentElement.getBoundingClientRect();
        return r.left>=p.left-1 && r.right<=p.right+1;
      }));
    }
    await shops.last().focus();
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(600);
    assert.equal(await current.textContent(),'Electronics');
    if(width===1320){
      const r=await road.boundingBox();
      await page.mouse.move(r.x+650,r.y+r.height*.6);
      await page.mouse.down();
      await page.mouse.move(r.x+200,r.y+r.height*.6,{steps:14});
      await page.mouse.up();
      await page.waitForTimeout(800);
      assert.equal(page.url(),base);
      assert(Number(await slider.inputValue())>1);
    }
    await page.locator('.district-controls select').selectOption('lamps');
    assert.equal(await page.locator('.district-sky em').count(),18);
    const name=await current.textContent();
    await page.locator('[data-view=street]').click();
    assert.equal(await page.locator('.tour-street h2').textContent(),name);
    await map.click();
    assert.equal(await current.textContent(),name);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const shop=road.locator('[aria-current]');
    const url=await shop.evaluate(a=>a.href);
    if(width<500)await shop.tap();else await shop.click();
    await page.waitForURL(url);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),width,'passed');
    await page.close();
   }
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
