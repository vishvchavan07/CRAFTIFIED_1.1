// Run against a local preview with playwright-core on NODE_PATH.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||5000)+'/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(8000);
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base);
    await page.locator('.cf-ink-pet.resting').waitFor();
    const pet=page.locator('.cf-ink-pet');
    assert(await pet.evaluate(el=>{
      const a=el.getBoundingClientRect(),b=el.parentElement.getBoundingClientRect();
      return a.x>=b.x+b.width/2 && a.right<=b.right+1;
    }));
    await page.locator('[data-cf-pet]:visible').click();
    assert.equal(await pet.count(),0);
    await page.locator('.cf-card a').first().click();
    const photo=page.locator('.cf-detail figure img').first();
    await photo.evaluate(el=>el.decode());
    await page.waitForTimeout(550);
    await photo.hover();
    const lens=page.locator('.atelier-lens:visible');
    await lens.waitFor();
    assert.equal(await lens.locator('img').evaluate(el=>el.src),await photo.evaluate(el=>el.currentSrc));
    await photo.click();
    await page.locator('.cf-viewer[open]').waitFor();
    assert.equal(await lens.count(),0);
    await page.keyboard.press('Escape');
    await page.emulateMedia({reducedMotion:'reduce'});
    await photo.hover();
    assert.equal(await lens.count(),0);
    await page.goto(base+'profiles.html');
    await page.locator('.mk-card .mk-open').first().waitFor();
    const count=await page.locator('.mk-card .mk-open').count();
    const desks=new Set();
    for(let i=0;i<count;i++){
      await page.locator('.mk-card .mk-open').nth(i).click();
      const desk=page.locator('.atelier-desk');
      await desk.waitFor();
      desks.add(await desk.evaluate(c=>c.dataset.studio));
      await page.locator('#makerDialog .mk-cover').click();
      assert(!await desk.isVisible());
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await page.waitForURL(u=>!u.searchParams.has('maker'));
    }
    assert(desks.size>=6);
    assert.deepEqual(errors,[]);
    console.log('Pet, magnifier, zoom and studios passed',Array.from(desks));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
