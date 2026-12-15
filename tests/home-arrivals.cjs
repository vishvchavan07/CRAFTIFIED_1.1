const {chromium,webkit}=require('@playwright/test');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||5000)+'/';
(async()=>{
  for(const engine of [chromium,webkit]){
    const mobile=engine===webkit;
    const browser=await engine.launch(mobile?{}:{channel:'chrome'});
    try{
      const page=await browser.newPage({viewport:{width:mobile?390:1400,height:850},
        isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'});
      page.setDefaultTimeout(7000);
      await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      await page.addInitScript(()=>{
        window.reveals=[];
        const animate=Element.prototype.animate;
        Element.prototype.animate=function(keys,options){
          const animation=animate.call(this,keys,options);
          if(animation.id==='maker-arrival')window.reveals.push({maker:this.dataset.maker,delay:options.delay});
          return animation;
        };
      });
      for(const mode of ['scroll','banner','reduce']){
        await page.emulateMedia({reducedMotion:mode==='reduce'?'reduce':'no-preference'});
        await page.goto(base);
        await page.evaluate(()=>document.fonts.ready);
        const cards=page.locator('#allProfiles .mk-card');
        const ids=await cards.evaluateAll(list=>list.map(el=>el.dataset.maker));
        assert.equal(ids.length,6);
        if(mode!=='scroll'){
          await page.evaluate(()=>window.reveals=[]);
          const link=page.getByRole('link',{name:'Explore makers',exact:true});
          if(mobile)await link.tap();else await link.click();
          await page.waitForFunction(()=>Math.abs(document.querySelector('#homeMakers').getBoundingClientRect().top-20)<2);
        }
        for(let i=0;i<ids.length;i++){
          await cards.nth(i).evaluate(card=>card.scrollIntoView({block:'center',behavior:'instant'}));
          if(mode!=='reduce')await page.waitForFunction(id=>reveals.some(row=>row.maker===id),ids[i]);
        }
        const log=await page.evaluate(()=>window.reveals);
        assert.deepEqual(log.map(row=>row.maker),mode==='reduce'?[]:ids);
        if(!mobile&&mode!=='reduce')assert(log[1].delay>log[0].delay&&log[2].delay>log[1].delay);
        await page.waitForFunction(()=>[...document.querySelectorAll('#allProfiles .mk-card')].every(card=>
          getComputedStyle(card).opacity==='1'&&!card.getAnimations().length));
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        console.log(engine.name(),mode,'passed',log.map(row=>row.delay));
      }
      assert.deepEqual(errors,[]);
    }finally{await browser.close();}
  }
})();
