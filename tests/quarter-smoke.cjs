// Run against the CRAFTIFIED preview, optionally passing its port.
const {chromium,webkit}=require('@playwright/test');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||5000)+'/';
(async()=>{
  for(const engine of [chromium,webkit]){
    const desktop=engine===chromium;
    const browser=await engine.launch(desktop?{channel:'chrome'}:{});
    try{
      for(const blocked of [false,true]){
        const page=await browser.newPage({viewport:{width:desktop?1320:390,height:844},
          isMobile:!desktop,hasTouch:!desktop,reducedMotion:'no-preference'});
        const errors=[],maps=new Set();
        page.setDefaultTimeout(16000);
        page.on('pageerror',e=>errors.push(e.message));
        page.on('console',msg=>{if(/shader error|invalid program|GL_INVALID/i.test(msg.text()))errors.push(msg.text())});
        await page.route('**/*',r=>{
          const url=r.request().url();
          if(!url.startsWith(base))return r.abort();
          if(url.includes('/materials/quarter/')){
            maps.add(url.split('/').pop());
            if(blocked)return r.abort();
          }
          return r.continue();
        });
        await page.goto(base);
        const section=page.locator('.paper-district');
        await section.evaluate(el=>el.scrollIntoView({behavior:'instant'}));
        for(const kind of ['story','street','map']){
          await section.locator('[data-view='+kind+']').click();
          await page.locator('.paper-district.scene-changing').waitFor({state:'detached'});
          if(kind==='map')break;
          const tour=page.locator('.tour-'+kind+'.rendered');
          await tour.waitFor();
          await tour.locator('[data-action=next]').click();
          await tour.locator('[data-action=light]').click();
          assert(await tour.locator('.tour-caption a').getAttribute('href'));
          await page.waitForTimeout(350);
          assert(await tour.isVisible());
        }
        const shells=section.locator('.has-bake');
        if(!blocked)await shells.last().waitFor({state:'attached'});
        assert.equal(await shells.count(),blocked?0:11);
        assert.equal(await section.locator('.district-road a img').count(),11);
        await section.locator('.city-pins button:visible').first().waitFor();
        assert(await section.locator('.tour-street canvas').isVisible());
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.reload();
        await section.locator('[data-view=map]').click();
        await section.locator('.map-front:visible').first().waitFor();
        if(!blocked)await shells.last().waitFor({state:'attached'});
        assert.equal(await section.locator('.drawn-front:visible').count(),blocked?11:0);
        assert.equal(maps.size,14);
        assert.deepEqual(errors,[]);
        console.log(engine.name(),blocked?'procedural and SVG fallback':'local materials and Cycles renders','passed');
        await page.close();
      }
    }finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
