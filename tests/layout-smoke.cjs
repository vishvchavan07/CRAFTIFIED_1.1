// Run with playwright-core on NODE_PATH and an isolated local server.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||5000)+'/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({reducedMotion:'reduce'});
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    for(const width of [320,375,768,960,1280]){
      await page.setViewportSize({width,height:800});
      await page.goto(base+'marketplace.html');
      await page.locator('.cf-filters summary').click();
      await page.evaluate(()=>document.fonts.ready);
      for(const selector of ['#conditionFilter','#sortSelect']){
        assert(await page.locator(selector).evaluate(el=>el.offsetWidth<=el.parentElement.clientWidth),
          selector+' overflows its label at '+width);
      }
      await page.goto(base);
      await page.locator('[data-view=map]').click();
      assert(await page.locator('.district-controls button').evaluateAll(buttons=>
        buttons.every(el=>el.scrollWidth<=el.clientWidth+1)),'shop arrows overflow at '+width);
      await page.goto(base+'profiles.html');
      const gallery=page.locator('.tour-gallery');
      await gallery.scrollIntoViewIfNeeded();
      await gallery.locator('img').evaluate(img=>img.decode());
      assert(await gallery.evaluate(el=>el.querySelector('img').getBoundingClientRect().bottom<=
        el.querySelector('.tour-caption').getBoundingClientRect().top+1),'overlapping caption at '+width);
      console.log('Layout passed',width);
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
