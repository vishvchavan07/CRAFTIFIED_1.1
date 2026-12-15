const {chromium,webkit}=require('@playwright/test');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||5000)+'/';
(async()=>{
  for(const engine of [chromium,webkit]){
    const mobile=engine===webkit;
    const browser=await engine.launch(mobile?{}:{channel:'chrome'});
    try{
      const page=await browser.newPage({viewport:{width:mobile?390:1360,height:844},
        isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(7000);
      await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
      const press=el=>mobile?el.tap():el.click();
      const dialog=page.locator('#makerDialog');
      const card=page.locator('.mk-card').first();
      const art=dialog.locator('.mk-art');
      const photo=()=>card.locator('.mk-art').evaluate(el=>el.src);
      const finished=async()=>{
        await dialog.waitFor({state:'hidden'});
        await page.waitForURL(url=>!url.searchParams.has('maker'));
        assert.equal(await page.locator('.mk-shared-art,.mk-origin').count(),0);
      };
      for(const route of ['','profiles.html']){
        await page.goto(base+route);
        await card.scrollIntoViewIfNeeded();
        await card.locator('.mk-art').evaluate(img=>img.decode());
        await page.waitForFunction(()=>!document.querySelector('.mk-card').getAnimations().length);
        const original=await photo();
        await press(card.locator('.mk-cover'));
        await dialog.locator('.mk-shared-art').waitFor();
        assert.equal(await dialog.locator('.mk-shared-art').evaluate(img=>img.src),original);
        await dialog.locator('.mk-shared-art').waitFor({state:'detached'});
        await press(dialog.locator('.mk-next'));
        await art.evaluate(img=>img.decode());
        assert.notEqual(await photo(),original);
        assert.equal(await photo(),await art.evaluate(img=>img.src));
        if(route)await page.goBack();else await press(dialog.locator('.maker-close'));
        await page.locator('#makerDialog.mk-returning').waitFor();
        await finished();
        await press(card.locator('.mk-cover'));
        await dialog.locator('.mk-shared-art').waitFor();
        await page.keyboard.press('Escape');
        await finished();
        await page.emulateMedia({reducedMotion:'reduce'});
        await press(card.locator('.mk-open'));
        await dialog.waitFor();
        assert.equal(await dialog.locator('.mk-shared-art').count(),0);
        await page.keyboard.press('Escape');
        await finished();
        await page.emulateMedia({reducedMotion:'no-preference'});
        console.log(engine.name(),route||'home','passed');
      }
      assert.deepEqual(errors,[]);
    }finally{await browser.close();}
  }
})();
