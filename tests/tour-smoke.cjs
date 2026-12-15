// Optional Chrome check: node tests/tour-smoke.cjs [local port].
const {chromium}=require('@playwright/test');
const assert=require('node:assert/strict');
const base=new URL('http://127.0.0.1:'+Number(process.argv[2]||5000)+'/').href;
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for(const width of [1280,375,320,390]){
      const fallback=width===320, reduce=width===390;
      const page=await browser.newPage({viewport:{width,height:800},hasTouch:width<600,
        isMobile:width<600,reducedMotion:reduce?'reduce':'no-preference'});
      page.setDefaultTimeout(9000);
      const errors=[],requests=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.route('**/*',route=>{
        const url=route.request().url();
        requests.push(url);
        return url.startsWith(base)?route.continue():route.abort();
      });
      if(fallback)await page.addInitScript(()=>{
        const original=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(name,...args){
          return name==='webgl2'?null:original.call(this,name,...args);
        };
      });
      async function enter(kind){
        const tour=page.locator('.tour-'+kind);
        await tour.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
        if(!reduce)await page.locator('.tour-'+kind+(fallback?'.flat':'.rendered')).waitFor();
        assert.equal(await page.locator('dialog[open],.tour-launch,.cf-exhibit-open').count(),0);
        assert(await tour.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
        if((width<=720||kind!=='product')&&!fallback&&!reduce){
          assert(await tour.evaluate(e=>e.querySelector('canvas').getBoundingClientRect().bottom<=
            e.querySelector('.tour-caption').getBoundingClientRect().top+1),kind+' canvas under caption');
        }
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        return tour;
      }
      await page.goto(base);
      await page.locator('.tour-story').waitFor();
      assert(!requests.some(url=>url.endsWith('.mp4')));
      const story=await enter('story');
      const play=story.locator('[data-action=play]');
      if(!reduce){
        await page.waitForFunction(()=>document.querySelector('.tour-story [data-action=play]').textContent==='Pause');
        await play.click();
      }else{
        await page.waitForTimeout(870);
        assert.equal(await play.textContent(),'Play');
        assert(!requests.some(url=>url.includes('/vendor/three/')));
      }
      await story.locator('[data-action=film]').click();
      const video=story.locator('video');
      await video.evaluate(async v=>{v.muted=true;await v.play();v.pause();v.currentTime=9;});
      await page.waitForFunction(()=>document.querySelector('.tour video').readyState>=2);
      assert.deepEqual(await video.evaluate(v=>[v.videoWidth,v.videoHeight,v.duration]),[1280,720,20]);
      await story.locator('[data-action=film]').click();
      await story.locator('[data-action=next]').click();
      assert.equal(await story.locator('h2').textContent(),'Mini Crochet Rose Bouquet');
      assert.match(await story.locator('a').getAttribute('href'),/maker=aditi&work=2/);
      await story.locator('[data-action=expand]').click();
      await page.locator('.cf-exhibit[open]').waitFor();
      await page.keyboard.press('Escape');
      async function switchView(name){
        await page.locator('[data-view='+name+']').click();
        assert.equal(await page.locator('.paper-district > :is(.tour,.paper-city):visible:not([inert])').count(),1);
        await page.locator('.paper-district.scene-changing').waitFor({state:'detached'});
        assert.equal(await page.locator('.paper-district > :is(.tour,.paper-city):visible').count(),1);
      }
      await switchView('map');
      await page.locator('.district-controls button:last-child').click();
      await page.waitForFunction(()=>document.querySelector('.district-road').scrollLeft>0);
      await page.waitForTimeout(900);
      await switchView('street');
      const street=await enter('street');
      assert.notEqual(await street.locator('h2').textContent(),'Art & craft');
      for(const mode of ['rain','snow','colour','lamps','normal']){
        await page.selectOption('.district-controls select',mode);
        await page.waitForTimeout(160);
        assert.equal(await page.locator('.paper-district').getAttribute('data-scene'),mode);
        if(!reduce&&!fallback)assert(await street.evaluate(e=>e.classList.contains('rendered')),mode);
        assert.equal(await page.locator('.district-road [aria-current] span').textContent(),await street.locator('h2').textContent());
      }
      const destination=await street.locator('.tour-caption a').getAttribute('href');
      await street.locator('.tour-caption a').click();
      await page.waitForURL(new URL(destination,base).href);
      await page.goto(base+'profiles.html');
      const gallery=await enter('gallery');
      await gallery.locator('[data-action=next]').click();
      assert.match(await gallery.locator('a').getAttribute('href'),/maker=/);
      await page.goto(base);
      await page.locator('.cf-card a').first().click();
      const product=await enter('product');
      const slider=product.locator('input');
      await page.waitForTimeout(650);
      const before=await slider.inputValue();
      await page.mouse.move(width*.5,380);
      await page.mouse.wheel(0,108);
      await page.waitForTimeout(660);
      const after=await slider.inputValue();
      if(!reduce)assert.notEqual(before,after);
      else assert.equal(before,after);
      if(!fallback && !reduce){
        // Reverse direction before the spring settles, then check it comes to rest.
        await page.evaluate(()=>window.scrollBy({top:-170,behavior:'instant'}));
        await page.waitForTimeout(65);
        await page.evaluate(()=>window.scrollBy({top:62,behavior:'instant'}));
        await page.waitForTimeout(850);
        assert(Math.abs(Number(await slider.inputValue())-Number(before))<.025);
        const canvas=product.locator('canvas');
        const rect=await canvas.boundingBox();
        const x=rect.x+rect.width*.5, y=rect.y+rect.height*.48;
        await page.mouse.move(x,y);
        await page.mouse.down();
        await page.mouse.move(x+rect.width*.14,y+10,{steps:5});
        await page.mouse.up();
        await page.waitForTimeout(500);
        assert(await product.evaluate(el=>el.classList.contains('rendered')));
        await product.locator('[data-action=light]').click();
        assert.equal(await product.locator('[data-action=light]').textContent(),'Day');
        await product.locator('[data-action=layers]').click();
      }
      await product.locator('[data-action=expand]').click();
      await page.locator('.cf-viewer[open]').waitFor();
      await page.keyboard.press('Escape');
      assert(await page.locator('.cf-contact').isVisible());
      assert.deepEqual(errors,[]);
      console.log('Inline scenes passed',width,reduce?'reduced motion':fallback?'fallback':'WebGL');
      await page.close();
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
