// Run against a local preview.
const {chromium,webkit}=require('@playwright/test');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||5000)+'/';
(async()=>{
  for(const engine of [chromium,webkit]){
    const mobile=engine===webkit;
    const browser=await engine.launch(mobile?{}:{channel:'chrome'});
    try{
      const page=await browser.newPage({viewport:{width:mobile?390:1320,height:850},
        hasTouch:mobile,isMobile:mobile,reducedMotion:'no-preference'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(18000);
      await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
      await page.goto(base);
      const group=page.locator('.paper-district');
      const button=name=>group.locator('[data-view='+name+']');
      const settled=async name=>{
        await page.locator('.paper-district:not(.scene-changing)').waitFor();
        assert.equal(await button(name).getAttribute('aria-pressed'),'true');
        assert.equal(await group.locator(':scope > :is(.tour,.paper-city):visible').count(),1);
        assert.equal(await group.locator('.scene-departing').count(),0);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      };
      const track=page.locator('.scene-track');
      async function scrollToPart(part,name){
        await track.evaluate((el,part)=>{
          const r=el.getBoundingClientRect();
          window.scrollBy({top:r.top+r.height*part,behavior:'instant'});
        },part);
        await page.locator('[data-view='+name+'][aria-pressed=true]').waitFor();
        await settled(name);
        const box=await group.boundingBox();
        assert(box.y>=0 && box.y+box.height<=850,'active scene within viewport');
      }
      await scrollToPart(0,'story');
      async function checkLens(kind,low,high){
        await page.waitForFunction(({kind,low,high})=>{
          const value=Number(document.querySelector('.tour-'+kind+' input').value);
          return value>low && value<high;
        },{kind,low,high});
      }
      await scrollToPart(.085,'story');
      await checkLens('story',2.5,3.0);
      await scrollToPart(.17,'story');
      await checkLens('story',4.8,5.4);
      await scrollToPart(.28,'street');
      await checkLens('street',3,4);
      await scrollToPart(.49,'street');
      await checkLens('street',10,10.4);
      const viewport=group.locator('.tour-street canvas');
      const shared=await viewport.elementHandle();
      await scrollToPart(.56,'map');
      await page.waitForFunction(()=>Number(document.querySelector('.tour-street canvas').dataset.altitude)>.44);
      assert(await shared.evaluate(el=>el===document.querySelector('.tour-street canvas')));
      assert(Number(await viewport.getAttribute('data-altitude'))<.52);
      assert.equal(await group.locator('.map-route input').inputValue(),'10');
      await scrollToPart(.69,'map');
      await page.waitForFunction(()=>document.querySelector('.tour-street canvas').dataset.altitude==='1.000');
      const pins=group.locator('.city-pins button:visible');
      assert(await pins.count()>=(mobile?5:11));
      await scrollToPart(.56,'map');
      await page.waitForFunction(()=>Number(document.querySelector('.tour-street canvas').dataset.altitude)<.52);
      assert(await shared.evaluate(el=>el===document.querySelector('.tour-street canvas')));
      await scrollToPart(.28,'street');
      await checkLens('street',3,4);
      await scrollToPart(0,'story');
      if(mobile)await button('map').tap();
      else await button('map').press('Enter');
      await settled('map');
      await scrollToPart(.25,'map');
      await page.waitForTimeout(550);
      await settled('map');
      const slider=group.locator('.map-route input');
      await page.waitForFunction(()=>Number(document.querySelector('.tour-street canvas').dataset.altitude)>.99);
      for(const roof of [false,true]){
        await page.waitForFunction(()=>document.querySelector('.tour-street canvas').dataset.altitude==='1.000');
        const pin=pins.nth(roof?3:1);
        const number=Number(await pin.textContent());
        const shop=group.locator('.district-road a').nth(number-1);
        const href=await shop.getAttribute('href');
        if(roof){
          const r=await pin.boundingBox();
          const x=r.x+r.width/2,y=r.y+r.height+11;
          if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
        }else if(mobile)await pin.tap();else await pin.press('Enter');
        await button('street').and(page.locator('[aria-pressed=true]')).waitFor();
        await settled('street');
        assert.equal(Number(await slider.inputValue()),number-1);
        await page.waitForFunction(()=>{
          const altitude=Number(document.querySelector('.tour-street canvas').dataset.altitude);
          return altitude>.1 && altitude<.9;
        });
        await page.waitForFunction(()=>document.querySelector('.tour-street canvas').dataset.altitude==='0.000');
        assert(await shared.evaluate(el=>el===document.querySelector('.tour-street canvas')));
        assert.equal(await group.locator('.tour-street .tour-caption a').getAttribute('href'),href);
        await checkLens('street',number-.69,number-.67);
        if(mobile)await button('map').tap();else await button('map').click();
        await settled('map');
      }
      await slider.fill('5');
      await page.waitForTimeout(700);
      const burst=()=>group.evaluate(g=>['street','story','street','map'].map(name=>{
        g.querySelector('[data-view='+name+']').click();
        return [g.classList.contains('scene-changing'),
          g.querySelectorAll(':scope > :is(.tour,.paper-city):not([hidden]):not([inert])').length];
      }));
      const switching=await burst();
      assert.deepEqual(switching.map(state=>state[1]),[1,1,1,1]);
      assert(switching[1][0] && switching[2][0]);
      await settled('map');
      assert.equal(await slider.inputValue(),'5');
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.locator('.scene-track.guided').waitFor({state:'detached'});
      for(const state of await burst())assert.deepEqual(state,[false,1]);
      await settled('map');
      assert.deepEqual(errors,[]);
      console.log(engine.name(),'passed switching, interruptions, selection and reduced motion');
    }finally{await browser.close();}
  }
})();
