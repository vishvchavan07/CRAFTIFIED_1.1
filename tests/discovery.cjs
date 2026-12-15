// Isolated buyer/seller interaction test. No pre-existing accounts or database.
const {webkit,chromium}=require('playwright-core');
const {spawn}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const uuid=require('node:crypto').randomUUID;
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'craft-member-'));
 const socket=require('node:net').createServer().listen(0,'127.0.0.1');
 await once(socket,'listening');const port=socket.address().port;await new Promise(done=>socket.close(done));
 const base='http://127.0.0.1:'+port+'/';
 const pin=uuid(),password=uuid();
 const server=spawn(process.execPath,['backend/server.js'],{env:{...process.env,KALAA_DATA_DIR:dir,ADMIN_PIN:pin,HOST:'127.0.0.1',PORT:String(port),COOKIE_SECURE:'false'},stdio:'ignore'});
 let browser;
 try{
  await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Server startup timeout')),8000);
    const probe=async()=>{try{if((await fetch(base+'api/health')).ok){clearTimeout(timeout);return resolve();}}catch{}
      if(server.exitCode===null)setTimeout(probe,100);
    };probe();
  });
  browser=await (process.argv[2]==='webkit'?webkit.launch():chromium.launch({channel:'chrome'}));
  const errors=[];
  async function page(){
    const p=await browser.newPage({viewport:{width:375,height:800}});
    p.setDefaultTimeout(6500);
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    return p;
  }
  const buyer=await page(),seller=await page(),admin=await page();
  const post=async(p,route,data)=>{
    const response=await p.request.post(base+'api/'+route,{data});
    assert(response.ok(),route+' '+response.status());return response.json();
  };
  const file='assets/images/works/Phonecoverpainting.jpeg';
  const photo='data:image/jpeg;base64,'+fs.readFileSync(file).toString('base64');
  const {user}=await post(seller,'auth/signup',{email:'seller@example.org',name:'Maker',password,roles:['seller'],bio:'Art',portfolioImages:[photo],idVerification:{file:{data:photo,type:'image/jpeg',name:'photo.jpg'}}});
  await post(buyer,'auth/signup',{email:'buyer@example.org',name:'Buyer',password,roles:['buyer']});
  await post(admin,'admin/login',{pin});await admin.goto(base+'admin.html');
  await post(admin,'admin/review',{id:await admin.evaluate(()=>KKState.kk_review_queue[0].id),action:'approved'});

  const guest=await page();
  const route=base+'api/admin/creator-discovery';
  for(const p of [guest,buyer,seller]){
    assert.equal((await p.request.get(route)).status(),403);
    assert.equal((await p.request.post(route,{data:{}})).status(),403);
    assert.equal((await p.request.get(base+'backend/data/discovery/shortlist.json')).status(),404);
  }
  const response=await admin.request.get(route);
  assert.equal(response.status(),200);
  assert.match(response.headers()['cache-control'],/no-store/);
  const rows=await response.json();
  assert.equal(rows.length,64);
  assert(rows.every(r=>!r.bookable&&!r.can_receive_payments&&!r.is_craftified_verified&&r.price_inr===null));
  for(const url of ['','profiles.html','marketplace.html','admin.html','mentor-booking.html','assets/js/skills.js']){
    const html=await (await guest.request.get(base+url)).text();
    assert(!rows.some(r=>html.includes(r.candidate_id)||html.includes(r.public_source_url)||html.includes(r.display_name)),url+' exposure');
  }
  const sources=await (await guest.request.get(base+'api/creator-sources')).json();
  assert.deepEqual(sources,rows.map(r=>[r.display_name,r.domain,r.profession,r.public_source_url]).sort()
    .map(([name,domain,profession,url])=>({name,domain,profession,url})));
  await guest.goto(base+'profiles.html#creatorSources');
  const links=guest.locator('.source-list a');
  await links.first().waitFor();
  assert.equal(await links.count(),64);
  for(const width of [320,375,1280]){
    await guest.setViewportSize({width,height:810});
    assert(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'directory width '+width);
  }
  await guest.selectOption('.source-tools select','Fashion & Beauty');
  assert.equal(await links.count(),2);
  await guest.fill('.source-tools input','Nail Artist');
  assert.equal(await links.count(),1);
  await guest.click('.source-tools button');
  assert.equal(await links.count(),64);
  await guest.setViewportSize({width:375,height:800});
  console.log('Public directory and private routes passed');
  await admin.click('#tabDiscovery');
  await admin.waitForSelector('.research-list button');
  assert.equal(await admin.locator('.research-list button').count(),64);
  await admin.check('.research-filters input[type=checkbox]');
  assert.equal(await admin.locator('.research-list button').count(),6);
  await admin.fill('.research-filters input[type=search]','Audio Editor');
  assert.equal(await admin.locator('.research-list button').count(),1);
  await admin.click('.research-list button');
  await admin.selectOption('.research-detail select','checking');
  await admin.fill('.research-detail textarea','Confirm the specialty.');
  await admin.click('.research-detail form button');
  await admin.getByText('Saved',{exact:true}).waitFor();
  for(const width of [320,390,768,1360]){
    await admin.setViewportSize({width,height:810});
    assert(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'admin width '+width);
  }
  await admin.reload();await admin.click('#tabDiscovery');
  await admin.fill('.research-filters input[type=search]','Audio Editor');
  assert.equal(await admin.locator('.research-detail textarea').inputValue(),'Confirm the specialty.');
  await post(admin,'admin/logout',{});
  assert.equal((await admin.request.get(route)).status(),403);
  console.log('Admin filters, review persistence, logout passed');
  await guest.goto(base);
  await guest.locator('#skillTiles a').first().waitFor();
  assert.equal(await guest.locator('#skillTiles a').count(),8);
  assert.equal(await guest.locator('#skillTiles a').filter({hasText:'No makers yet'}).count(),5);
  await guest.locator('#skillTiles a[href*="domain=tech"]').click();
  await guest.getByRole('heading',{name:'No makers yet in Technology'}).waitFor();
  assert.equal(await guest.locator('.mk-card').count(),0);
  await guest.click('#clearMakers');
  assert.equal(await guest.locator('.mk-card').count(),7);
  await guest.goto(base);
  await guest.locator('#skillTiles a[href*="domain=art"]').click();
  await guest.waitForURL(/domain=art/);
  assert.equal(await guest.locator('#makerDomain').inputValue(),'art');
  await guest.click('#filterToggle');
  await guest.selectOption('#makerProfession','Crochet Artist');
  await guest.click('#showMakers');
  assert.equal(await guest.locator('.mk-card').count(),1);
  await guest.reload();
  assert.equal(await guest.locator('#makerProfession').inputValue(),'Crochet Artist');
  await guest.click('#makerCount button');
  assert.equal(await guest.locator('.mk-card').count(),7);
  await seller.goto(base+'create-profile.html');
  assert.equal(await seller.locator('#professionPicker optgroup option').count(),64);
  await seller.selectOption('#professionPicker','Game Developer');
  assert((await seller.inputValue('#hobbies')).includes('Game Developer'));
  await post(seller,'profiles',{name:'Studio Tester',title:'Game Developer',bio:'Interactive design',priceRange:{min:199,max:600},gallery:[],hobbies:['Game Developer']});
  await guest.goto(base+'profiles.html?domain=tech');
  assert.equal(await guest.locator('.mk-card').count(),1);
  assert.match(await guest.locator('.mk-card .mk-avatar').getAttribute('src'),/^data:image/);
  await guest.click('.missing-work .mk-cover');
  await guest.waitForSelector('#makerDialog[open] .missing-work');
  assert.equal(await guest.locator('#makerDialog .mk-expand').count(),0);
  assert.equal(await guest.locator('#makerAmount').inputValue(),'199');
  await guest.keyboard.press('Escape');
  assert.deepEqual(errors,[]);
  console.log('Public skill navigation, seller tags, empty portfolio and price passed');
 }finally{
   await browser?.close();
   if(server.exitCode===null){const done=once(server,'exit');server.kill();await done;}
   fs.rmSync(dir,{force:true,recursive:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1});
