const {chromium,webkit}=require('playwright-core');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||5000)+'/';
(async()=>{
 const type=process.argv[3]==='webkit'?webkit:chromium;
 const browser=await type.launch(type===chromium?{channel:'chrome'}:{});
 try{
  for(const [width,height] of [[1360,820],[375,812],[320,568],[844,390],[768,1024]]){
   const page=await browser.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000,reducedMotion:'reduce'});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   page.setDefaultTimeout(8000);
   async function snap(name){
     if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+type.name()+name+width+'.png'});
   }
   await page.goto(base+'marketplace.html');
   await page.locator('#marketplaceCards .shop-actions').first().waitFor();
   await page.evaluate(async()=>{
     await document.fonts.ready;
     window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
     await document.querySelector('.market-signature img').decode();
     window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
   });
   await page.waitForTimeout(400);
   await snap('footer');
   assert(await page.evaluate(()=>{
     const nav=document.querySelector('.cf-bottom').getBoundingClientRect();
     return document.querySelector('.market-colophon').getBoundingClientRect().bottom<=(nav.height?nav.top:innerHeight)+1;
   }));
   const gap=await page.evaluate(()=>document.querySelector('.market-end').getBoundingClientRect().top-document.querySelector('.cf-examples').getBoundingClientRect().bottom);
   assert(gap>=0&&gap<=40);
   await page.locator('.market-signature #kkChatbotWidget').click();
   await page.locator('#kkChatbotModal.open').waitFor();
   await page.locator('#kkChatClose').click();
   assert.equal(await page.locator('.market-end a').count(),10);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.goto(base);
   const tour=page.locator('.tour-story');
   await tour.locator('[data-action=next]').click();
   await tour.locator('[data-action=expand]').click();
   const d=page.locator('.cf-reel[open]');
   await d.locator('.centre img').evaluate(img=>img.decode());
   await page.waitForTimeout(350);
   await snap('work');
   assert.equal(await d.locator('.spotlight-byline strong').evaluate(el=>getComputedStyle(el).color),'rgb(255, 244, 246)');
   for(let i=0;i<5;i++){
     await d.locator('.spotlight-strip button').nth(i).click();
     const img=d.locator('.centre img');
     await img.evaluate(a=>a.decode());
     assert.match(await img.getAttribute('src'),/real-works/);
     assert.match(await d.locator('a').getAttribute('href'),/profiles.html\?maker=.+&work=\d+/);
     assert(await img.evaluate(a=>{const b=a.getBoundingClientRect();return b.width>0&&b.height>0&&b.bottom<=innerHeight+1&&b.left>=-1&&b.right<=innerWidth+1}),'image '+width);
   }
   await d.getByRole('button',{name:'Zoom',exact:true}).click();
   await d.getByRole('button',{name:'Fit',exact:true}).click();
   await page.keyboard.press('Escape');
   await d.waitFor({state:'hidden'});
   assert.deepEqual(errors,[]);
   console.log(type.name(),width,'passed');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
