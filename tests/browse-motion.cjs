const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||5000)+'/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const width of [1280,375]){
      const reduced=width===375;
      const page=await browser.newPage({viewport:{width,height:830},reducedMotion:reduced?'reduce':'no-preference'});
      await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
      await page.addInitScript(()=>{
        addEventListener('pagereveal',e=>{window.browseReveal=!!e.viewTransition?.types.has('browse');});
      });
      await page.goto(base);
      const listing=page.locator('.cf-card a').first();
      const url=await listing.evaluate(a=>a.href);
      if(!reduced){
        // Scrolling clears tilt. Finish positioning the listing before hovering.
        await listing.evaluate(async link=>{
          await document.fonts.ready;
          await link.querySelector('img').decode();
          link.scrollIntoView({block:'center',behavior:'instant'});
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        });
        await listing.hover({position:{x:12,y:15}});
        await page.waitForFunction(()=>document.querySelector('.cf-card[data-tilting]')?.style.getPropertyValue('--lift-x'));
      }
      await listing.click();
      await page.waitForURL(url);
      await page.waitForSelector('.cf-detail figure img');
      const supported=await page.evaluate(()=>CSS.supports('selector(:active-view-transition-type(browse))'));
      if(supported){
        await page.waitForFunction(()=>window.browseReveal!==undefined,null,{timeout:5000});
        assert.equal(await page.evaluate(()=>window.browseReveal),!reduced);
      }
      await page.goBack();
      await page.locator('.cf-card').first().waitFor();
      console.log('Browse and back passed',width,{supported,reduced});
      await page.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
