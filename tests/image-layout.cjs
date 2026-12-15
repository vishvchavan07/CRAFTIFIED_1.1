// Run against a local preview with Playwright Core on NODE_PATH.
const {chromium,webkit}=require('@playwright/test');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||5000)+'/';
(async()=>{
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{});
  try{
   const width=engine===chromium?1360:375;
   const p=await browser.newPage({viewport:{width,height:840},reducedMotion:'reduce'});
   p.setDefaultTimeout(6000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.on('response',r=>{if(r.request().resourceType()==='image'&&!r.ok())errors.push(r.url())});
   for(const file of ['index','profiles','mentor-booking','marketplace']){
    await p.goto(base+file+'.html');
    await p.evaluate(()=>document.fonts.ready);
    const selector={index:'.cf-explore',profiles:'.cf-studio-grid','mentor-booking':'#mentorCards',marketplace:'.cf-examples'}[file];
    const block=p.locator(selector);
    await block.waitFor();
    await block.evaluate(el=>Promise.all([...el.querySelectorAll('img')].map(img=>{img.loading='eager';return img.decode()})));
    assert.equal(await p.locator('img[src*="/studios/"]').count(),0);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),file+' overflow');
    if(process.env.SHOTS)await block.screenshot({path:process.env.SHOTS+'/'+file+width+'.png'});
    if(file==='index'){
     const first=p.locator('#allProfiles .mk-card').first();
     const cards=p.locator('#allProfiles .mk-card');
     assert.equal(await cards.count(),6);
     assert.equal(await p.locator('#moreMakers').count(),0);
     assert.equal(await cards.locator('.mk-art:visible').count(),6);
     assert((await first.boundingBox()).y<p.viewportSize().height);
     await cards.last().locator('.mk-open').click();
     await p.waitForSelector('#makerDialog[open]');
     await p.keyboard.press('Escape');
     await p.waitForSelector('#makerDialog[open]',{state:'detached'});
     await p.fill('#profileSearch','Gauri');
     await first.locator('.mk-save').click();
     await p.click('#savedMakers');
     assert.equal(await p.locator('#allProfiles .mk-card').count(),1);
     await first.locator('.mk-open').click();
     await p.waitForSelector('#makerDialog[open]');
     await p.keyboard.press('Escape');
     await p.waitForSelector('#makerDialog[open]',{state:'detached'});
     await first.locator('.mk-identity h2 button').click();
     await p.waitForSelector('#creatorPreview[open]');
     await p.keyboard.press('Escape');
     await p.click('#filterToggle');
     await p.click('#showMakers');
     assert.equal(await p.locator('#skillTiles .skill-tile').count(),8);
    }
    if(file==='mentor-booking'){
     assert.equal(await p.locator('.mentor-identity img').count(),6);
     await p.fill('#mentorSearch','Samyak');
     await p.locator('#mentorCards [data-book-mentor="2"]').waitFor();
     assert.equal(await p.locator('.mentor-card').count(),1);
     assert.equal(await p.locator('#mentorCount').textContent(),'1 mentor');
     await p.click('#resetMentors');
     assert.equal(await p.locator('.mentor-card').count(),6);
    }
   }
   const links=await p.locator('.cf-example-grid a').evaluateAll(anchors=>anchors.map(a=>[a.href,a.closest('figure').querySelector('img').src]));
   assert.equal(links.length,9);
   for(const [href,src] of links){
    await p.goto(href);
    const photo=p.locator(href.includes('listing.html')?'#listingDetail figure img':'#makerDialog[open] .mk-art').first();
    await photo.waitFor();
    assert.equal(await photo.evaluate(img=>img.src),src,href);
   }
   assert.deepEqual(errors,[]);
   console.log(engine.name(),width,'image and link checks passed');
  }finally{await browser.close()}
 }
})();
