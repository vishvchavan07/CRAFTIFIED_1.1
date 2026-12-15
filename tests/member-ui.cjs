// Isolated buyer/seller interaction test. No pre-existing accounts or database.
const {chromium}=require('playwright-core');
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
  browser=await chromium.launch({channel:'chrome'});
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
  const {item}=await post(seller,'listings',{name:'Hand-painted case',image:photo,description:'Floral pattern',size:'NA',category:'art',condition:'Good',listingType:'Sell Only',buyPrice:450});
  await seller.goto(base+'sell-item.html');
  const next=()=>seller.getByRole('button',{name:'Continue',exact:true}).click();
  await seller.selectOption('#category','art');await seller.selectOption('#size','NA');await next();
  await seller.fill('#itemName','Handmade print');await seller.fill('#description','Floral pattern');await next();
  await seller.setInputFiles('#mainPhotoInput',file);
  await seller.setInputFiles('#photoBox1 input','assets/images/works/Resinartkeychains.jpeg');
  await seller.waitForSelector('.swap-photos:enabled');
  const second=await seller.locator('#photoBox1 img').getAttribute('src');
  await seller.click('.swap-photos');
  assert((await seller.locator('#photoBox0 img').getAttribute('src'))===second);
  assert(await seller.evaluate(()=>photoResults[0].dataUrl===document.querySelector('#photoBox0 img').src && document.querySelector('#mainPhotoInput').files[0].name==='Resinartkeychains.jpeg'));
  await next();await seller.selectOption('#condition','Good');await next();
  await seller.getByText('Sell Only',{exact:true}).click();await seller.fill('#priceBuy','460');await next();
  assert((await seller.locator('.listing-summary img').getAttribute('src'))===second);
  await seller.getByRole('button',{name:'Edit pricing'}).click();
  assert.equal(await seller.inputValue('#priceBuy'),'460');
  await next();
  assert.equal(await seller.locator('.listing-summary img').getAttribute('src'),second);
  console.log('Photo order, processed results and preview passed');
  const thread=await post(buyer,'chat/open',{listingId:item.id});
  await post(seller,'chat/send',{threadId:thread.id,text:'The case is ready.'});
  await buyer.goto(base+'messages.html');
  await buyer.click('.thread-item');await buyer.click('.chat-context summary');
  assert.equal(await buyer.locator('#chatItem').getAttribute('href'),'listing.html?id='+item.id);
  await buyer.click('.chat-prompts button:first-child');
  assert.equal(await buyer.inputValue('#msgInput'),'Is this still available?');
  assert.equal(await buyer.locator('.msg-mine').count(),0);
  await buyer.click('#sendBtn');
  await buyer.waitForSelector('.msg-mine');
  for(let i=0;i<9;i++)await post(seller,'chat/send',{threadId:thread.id,text:'Pattern option '+String.fromCharCode(65+i)});
  await buyer.waitForFunction(()=>document.querySelectorAll('.msg-bubble').length===11);
  await buyer.evaluate(()=>document.querySelector('#messagesArea').scrollTop=0);
  await post(seller,'chat/send',{threadId:thread.id,text:'More patterns soon.'});
  await buyer.waitForFunction(()=>document.querySelectorAll('.msg-bubble').length===12);
  assert.equal(await buyer.locator('#messagesArea').evaluate(el=>el.scrollTop),0);
  await post(buyer,'bookings',{kind:'creator',key:user._id,budget:'Rs 310',brief:'Print',referenceImage:photo});
  await seller.goto(base+'my-profile.html');
  assert.equal(await seller.locator('.account-jumps a:visible').count(),3);
  await seller.click('.store-preview summary');
  assert.equal(await seller.locator('.store-preview a').count(),1);
  await seller.click('.cf-project summary');
  await seller.click('.reference-open');
  await seller.locator('.project-image img').evaluate(img=>img.decode());
  await seller.keyboard.press('Escape');
  assert.equal(await seller.locator('.project-image[open]').count(),0);
  console.log('Public listing preview and private project viewer passed');
  for(const width of [320,1360]){
    for(const [p,url] of [[buyer,'chat.html?t='+thread.id],[buyer,'messages.html'],[buyer,'my-profile.html'],[seller,'my-profile.html'],[admin,'admin.html']]){
      await p.setViewportSize({width,height:810});await p.goto(base+url);await p.evaluate(()=>document.fonts.ready);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),url+' overflow at '+width);
    }
  }
  assert.equal(await buyer.locator('.account-jumps a:visible').count(),1);
  await admin.locator('#tabQueue').press('ArrowRight');
  assert(await admin.locator('#tabSafety').evaluate(e=>e===document.activeElement));
  assert.deepEqual(errors,[]);console.log('Chat, scroll preservation, account and admin layouts passed');
 }finally{
   await browser?.close();
   if(server.exitCode===null){const done=once(server,'exit');server.kill();await done;}
   fs.rmSync(dir,{force:true,recursive:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1});
