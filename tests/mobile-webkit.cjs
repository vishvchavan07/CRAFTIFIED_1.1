// Run with Playwright against an isolated local preview. Optional engine argument "chrome".
const {webkit,chromium}=require('@playwright/test');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||5000)+'/';
(async()=>{
 const browser=await (process.argv[3]==='chrome'?chromium.launch({channel:'chrome'}):webkit.launch());
 try{
  for(const [width,height] of [[320,568],[568,320],[844,390],[390,844],[768,1024],[1280,800]]){
   const p=await browser.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000,
     reducedMotion:width===768?'reduce':'no-preference'});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.setDefaultTimeout(10000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'profiles.html?maker=gauri');
   const d=p.locator('#makerDialog[open]');
   await d.waitFor();
   await p.waitForTimeout(500);
   const check=async()=>{
     const result=await d.evaluate(el=>{
       const q=s=>el.querySelector(s);
       const button=q('.mk-book .cf-primary').getBoundingClientRect();
       return [q('.mk-head').scrollWidth-q('.mk-head').clientWidth,
          button.bottom-innerHeight,q('.mk-book').scrollWidth-q('.mk-book').clientWidth,
          q('.mk-spread').scrollWidth-q('.mk-spread').clientWidth];
     });
     assert(result.every(x=>x<=1),width+' overflow '+result);
   };
   await check();
   const original=await d.locator('.mk-art').getAttribute('src');
   await d.locator('#makerAmount').fill('510');
   assert.equal(await d.locator('#makerBudget').inputValue(),'510');
   await d.locator('.mk-next').click();
   assert.notEqual(await d.locator('.mk-art').getAttribute('src'),original);
   await d.locator('.mk-art').evaluate(el=>el.decode());
   // Synthetic touch sequences exercise the gesture handlers in both engines.
   const swipes=await d.locator('.mk-cover').evaluate(el=>{
     const gallery=el.closest('.mk-gallery'),art=el.querySelector('img');
     const send=(type,x,y)=>{
       const e=new Event(type,{bubbles:true});
       e.changedTouches=[{clientX:x,clientY:y}];
       e.touches=type==='touchend'?[]:e.changedTouches;
       el.dispatchEvent(e);
     };
     const start=gallery.dataset.index;
     send('touchstart',160,80);
     send('touchmove',142,84);
     const follows=!!art.style.translate;
     send('touchcancel',142,84);
     send('touchstart',160,80);
     send('touchmove',95,190);
     send('touchend',95,190);
     const stayed=gallery.dataset.index===start&&!art.style.translate;
     send('touchstart',160,80);
     send('touchmove',75,82);
     send('touchend',75,82);
     return [follows,stayed,gallery.dataset.index!==start,!art.style.translate];
   });
   assert.deepEqual(swipes,[width!==768,true,true,true]);
   await d.locator('.mk-art').evaluate(el=>el.decode());
   await p.waitForTimeout(400);
   await d.locator('.mk-cover').click();
   await d.locator('[data-zoom="1"]').click();
   assert.equal(await d.locator('[data-zoom="0"]').textContent(),'200%');
   const cover=d.locator('.mk-cover');
   const box=await cover.boundingBox();
   await p.mouse.move(box.x+box.width*.45,box.y+box.height*.5);
   await p.mouse.down();
   await p.mouse.move(box.x+box.width*.62,box.y+box.height*.64,{steps:6});
   await p.mouse.up();
   await p.waitForTimeout(650);
   assert(await d.locator('.enlarged .mk-art').evaluate(a=>{
     const matrix=new DOMMatrix(getComputedStyle(a).transform);
     const fit=Math.min(a.clientWidth/a.naturalWidth,a.clientHeight/a.naturalHeight);
     return Math.hypot(matrix.e,matrix.f)>0 && Math.abs(matrix.e)<=Math.max(0,a.naturalWidth*fit-a.clientWidth/2)+1 &&
       Math.abs(matrix.f)<=Math.max(0,a.naturalHeight*fit-a.clientHeight/2)+1;
   }),'pan bounds '+width);
   await p.keyboard.press('Escape');
   await check();
   await d.locator('.maker-close').click();
   await p.goto(base+'marketplace.html');
   for(let i=0;i<3;i++)await p.locator('#marketplaceCards [data-compare]').nth(i).click();
   await p.locator('.compare-tray .cf-primary').click();
   const cols=p.locator('.shop-columns');
   assert(await cols.evaluate(el=>el.children[1].getBoundingClientRect().right<=el.getBoundingClientRect().right+1));
   if(width<=760){
     await p.locator('.shop-pair').click();
     await p.waitForFunction(()=>document.querySelector('.shop-columns').scrollLeft>1);
   }
   await p.keyboard.press('Escape');
   await p.goto(base+'listing.html?id=College%20Blazer');
   await p.locator('.cf-contact').waitFor();
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'listing '+width);
   assert.deepEqual(errors,[]);
   console.log(browser.browserType().name(),width,height,'passed');
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
