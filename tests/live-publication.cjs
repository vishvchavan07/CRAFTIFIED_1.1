'use strict';
const {chromium,webkit,request}=require('@playwright/test');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {randomUUID}=require('node:crypto');
async function run(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cf-live-'));
  const pin=randomUUID();
  const proc=spawn(process.execPath,['backend/server.js'],{env:{...process.env,PORT:'0',HOST:'127.0.0.1',KALAA_DATA_DIR:dir,ADMIN_PIN:pin,COOKIE_SECURE:'false',RAZORPAY_KEY_SECRET:'',RAZORPAY_KEY_ID:''},stdio:['ignore','pipe','inherit']});
  const browsers=[],errors=[];
  try{
    const baseURL=await new Promise((resolve,reject)=>{
      proc.stdout.on('data',chunk=>{const url=String(chunk).match(/http:\/\/127.0.0.1:\d+/);if(url)resolve(url[0]);});
      proc.once('exit',()=>reject(Error('Server stopped')));
    });
    const seller=await request.newContext({baseURL});
    async function post(client,route,data){
      const res=await client.post('/api/'+route,{data});
      assert.equal(res.status(),200,route);return res.json();
    }
    async function screen(engine,width,url){
      const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{executablePath:process.env.CF_WEBKIT||webkit.executablePath()});
      browsers.push(browser);
      const p=await browser.newPage({baseURL,viewport:{width,height:820},isMobile:width<500,reducedMotion:'reduce'});
      p.setDefaultTimeout(11000);
      await p.route('**/*',r=>r.request().url().startsWith(baseURL)?r.continue():r.abort());
      p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
      if(url==='admin')await post(p.request,'admin/login',{pin});
      await p.goto('/'+url+'.html');await p.evaluate(()=>window.liveMarker=true);
      return p;
    }
    const home=await screen(chromium,1380,'index');
    const mobile=await screen(process.env.CF_CHROME_ONLY?chromium:webkit,375,'profiles');
    const admin=await screen(chromium,1150,'admin');
    const photo=name=>'data:image/jpeg;base64,'+fs.readFileSync('assets/images/works/'+name+'.jpeg').toString('base64');
    const image=photo('Phonecoverpainting');
    const {user}=await post(seller,'auth/signup',{name:'Live Artist',email:'live@example.org',roles:['seller'],password:randomUUID(),bio:'Custom portraits',disclosure:'assisted',portfolioImages:[image],idVerification:{file:{data:image}}});
    await admin.locator('#queueList').getByText(/Live Artist/).first().waitFor({state:'attached'});
    const selector='#allProfiles [data-maker="'+user._id+'"]';
    assert.equal(await home.locator(selector).count(),0);
    await post(admin.request,'admin/review',{id:user._id,action:'approved'});
    for(const p of [home,mobile]){
      await p.locator(selector).getByText('Includes AI-assisted work').waitFor({state:'attached'});
      assert.equal(await p.locator('#allProfiles [data-maker]').count(),7);
      assert(await p.evaluate(()=>window.liveMarker&&document.documentElement.scrollWidth<=innerWidth+1));
    }
    console.log('Live registration, approval, disclosure and original six makers passed');
    await mobile.fill('#profileSearch','Live Artist');
    const second=photo('Resinartkeychains');
    const result=await post(seller,'profile/me',{images:[user.portfolioImages[0],second],disclosure:'original'});
    const key=result.user.versionId;
    await admin.waitForFunction(id=>KKState.kk_review_queue.some(q=>q.id===id),key);
    const pending=await admin.evaluate(id=>KKState.kk_review_queue.find(q=>q.id===id).portfolio.images[1].data,key);
    assert.equal((await home.request.get(pending)).status(),404);
    assert.equal((await seller.get(pending)).status(),200);
    await post(admin.request,'admin/review',{id:key,action:'approved'});
    await mobile.locator(selector).getByText('2 pieces in portfolio').waitFor({state:'attached'});
    assert.equal(await mobile.inputValue('#profileSearch'),'Live Artist');
    assert.equal((await home.request.get(pending)).status(),200);
    await post(seller,'listings',{name:'Live print',category:'art',description:'Signed',listingType:'Sell Only',buyPrice:90,image});
    await home.locator('#homeListings').getByText('Live print').waitFor({state:'attached'});
    assert(await home.evaluate(()=>window.liveMarker));
    console.log('Private update, live portfolio, search retention and listing publication passed');
    for(const page of ['signup','create-profile','sell-item']){
      await mobile.goto('/'+page+'.html');
      if(!mobile.url().includes(page))continue;
      assert.equal(await mobile.locator('#workOrigin').count(),1,page);
    }
    assert.deepEqual(errors,[]);
    await seller.dispose();
  }finally{
    await Promise.all(browsers.map(b=>b.close()));
    if(proc.exitCode===null){proc.kill();await once(proc,'exit');}
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
