// Run with playwright-core on NODE_PATH against an isolated preview.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||5000)+'/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    for(const width of [320,390,860,1280]){
      await page.setViewportSize({width,height:width===320?640:800});
      await page.goto(base+'profiles.html');
      await page.locator('.mk-open').first().waitFor();
      if(width===390 || width===1280)await page.locator('[data-cf-theme]:visible').click();
      const cards=page.locator('.mk-card');
      const dialog=page.locator('#makerDialog');
      const count=await cards.count();
      for(let i=0;i<count;i++){
        await cards.nth(i).locator('.mk-open').click();
        await dialog.waitFor();
        await dialog.locator('.mk-art').evaluate(img=>img.decode());
        const fits=await dialog.evaluate(d=>{
          const panel=d.querySelector(innerWidth<=800?'.mk-spread':'.mk-info');
          panel.scrollTop=panel.scrollHeight;
          return ['.mk-head','.mk-book','.mk-spread','.mk-plate'].every(selector=>{
            const node=d.querySelector(selector);
            return node.scrollWidth<=node.clientWidth+1;
          }) && d.querySelector('.mk-head').getBoundingClientRect().top>=0 &&
            d.querySelector('.mk-book').getBoundingClientRect().bottom<=innerHeight+1;
        });
        assert(fits,'Overflow at '+width+' for maker '+i);
        if(await dialog.locator('.mk-next').count()){
          await dialog.locator('.mk-next').click();
          const index=await dialog.locator('.mk-gallery').getAttribute('data-index');
          assert.equal(await dialog.locator('.mk-thumbs [aria-pressed=true]').getAttribute('data-position'),index);
        }
        await dialog.locator('.mk-cover').click();
        await dialog.locator('.enlarged').waitFor();
        await page.keyboard.press('Escape');
        await dialog.locator('.maker-close').click();
        await page.waitForURL(u=>!u.searchParams.has('maker'));
      }
      console.log(width,count,'portfolios passed');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
