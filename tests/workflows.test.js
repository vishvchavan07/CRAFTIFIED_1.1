'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {createServer}=require('node:net');
const jpeg='data:image/jpeg;base64,'+fs.readFileSync(path.join(__dirname,'../assets/images/works/Phonecoverpainting.jpeg')).toString('base64');
test('Independent users share approved listings, conversations, requests and reviews across restarts',async t=>{
 const probe=createServer().listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
 const base='http://127.0.0.1:'+port,dir=fs.mkdtempSync(path.join(os.tmpdir(),'kk-test-'));let proc;
 async function start(){
  proc=spawn(process.execPath,['backend/server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:String(port),HOST:'127.0.0.1',ADMIN_PIN:'test-admin',KALAA_DATA_DIR:dir,RAZORPAY_KEY_ID:'',RAZORPAY_KEY_SECRET:'',COOKIE_SECURE:'false'},stdio:'pipe'});
  for(let i=0;i<100;i++){try{if((await fetch(base+'/api/health')).ok)return;}catch{}await new Promise(r=>setTimeout(r,50));}
  throw Error('Server startup failed');
 }
 async function stop(){if(proc&&proc.exitCode===null){const done=once(proc,'exit');proc.kill();await done;}}
 t.after(async()=>{await stop();fs.rmSync(dir,{recursive:true,force:true});});await start();
 function client(){
  let cookie='';
  return {get(path){return fetch(base+path,{headers:{Cookie:cookie}});},async post(route,body,status=200){
    const r=await fetch(base+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
    const data=await r.json();assert.equal(r.status,status,route+' '+JSON.stringify(data));const c=r.headers.getSetCookie();if(c.length)cookie=c[0].split(';')[0];return data;
  },async state(page){const html=await (await fetch(base+'/'+page,{headers:{Cookie:cookie}})).text();return JSON.parse(html.match(/id="kk-state">([^<]+)<\/script>/)[1]);}};
 }
 const seller=client(),buyer=client(),staff=client(),guest=client();
 const signup={name:'Test Seller',email:'seller@campus.edu',password:'Unicode⛵Test',roles:['seller'],college:'Campus',bio:'Student artist',portfolioImages:[jpeg],idVerification:{file:{data:jpeg,type:'image/png',name:'id.png'}}};
 for (const address of ['personal@example.com','maker@studio.in']) {
   const account=client();
   const {user}=await account.post('auth/signup',{name:'Public member',email:address,password:signup.password,roles:['buyer']});
   assert.equal(user.college,'');
   await account.post('auth/logout',{});
   const remembered=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:address,password:signup.password,remember:true})});
   assert.equal(remembered.status,200);
   const attributes=remembered.headers.getSetCookie()[0].split(';').slice(1).map(value=>value.trim().toLowerCase());
   assert.ok(attributes.includes('httponly'));
   assert.ok(attributes.includes('samesite=strict'));
   assert.ok(attributes.includes('max-age=2592000'));
   await account.post('auth/login',{email:address,password:signup.password});
   assert.equal((await account.state('my-profile.html')).kk_current_user.email,address);
 }
 await guest.post('auth/signup',{...signup,email:'invalid-email'},400);
 const {user:s}=await seller.post('auth/signup',signup);assert.equal(s.reviewStatus,'pending');assert.ok(!s.hash&&!s.idVerification);
 const itemData={name:'Artwork',description:'Signed student artwork',size:'M',category:'fest',condition:'Good',listingType:'Sell Only',buyPrice:250,image:jpeg};
 await seller.post('listings',itemData,403);await guest.post('auth/signup',signup,409);
 await buyer.post('auth/signup',{...signup,name:'Buyer',email:'buyer@campus.edu',roles:['buyer']});
 await staff.post('admin/login',{pin:'test-admin'});const queue=(await staff.state('admin.html')).kk_review_queue;
 assert.equal(queue.length,1);await staff.post('admin/review',{id:queue[0].id,action:'approved'});
 const draft={name:'Campus creator',title:'Art prints',bio:'Original prints',story:'Student art studio',college:'College',branch:'AIML',year:'Second Year',image:jpeg,gallery:[{src:jpeg}],hobbies:['Drawing'],roles:['Peer Mentor'],negotiable:true,priceRange:{min:100,max:300}};
 await seller.post('profiles',draft);
 const before=(await seller.state('create-profile.html')).kk_profile_editor;
 assert.match(before.image,/^\/media\//);
 await seller.post('profiles',{...before,title:'Updated studio'});
 const edited=(await seller.state('create-profile.html')).kk_profile_editor;
 assert.equal(edited.title,'Updated studio');
 assert.equal(edited.image,before.image);
 assert.deepEqual(edited.gallery,before.gallery);
 assert.ok(edited.negotiable);
 assert.deepEqual(edited.roles,['Peer Mentor']);
 const feedbackPath='/feedback.html?target=platform%40kalaakart.edu';
 const redirected=await fetch(base+feedbackPath,{redirect:'manual'});
 assert.equal(redirected.status,302);
 assert.equal(new URL(redirected.headers.get('location'),base).searchParams.get('redirect'),feedbackPath);
 const {item}=await seller.post('listings',itemData);
 const visible=await guest.state('marketplace.html');assert.equal(visible.kk_user_listings[0].id,item.id);assert.ok(!visible.kk_safety_reports);assert.ok(!visible.kk_users[0].emergencyContact);
 const {item:flagged}=await seller.post('listings',{...itemData,imageFlags:['uniform_color']});assert.ok(!(await guest.state('marketplace.html')).kk_user_listings.some(i=>i.id===flagged.id));
 await staff.post('admin/review',{id:flagged.id,action:'approved'});
 const thread=await buyer.post('chat/open',{listingId:item.id});await buyer.post('chat/send',{threadId:thread.id,text:'Is the artwork available?'});
 await seller.post('chat/send',{threadId:thread.id,text:'Yes, it is available.'});
 assert.equal((await buyer.state('messages.html')).kk_chats[0].messages.length,2);
 await guest.post('chat/send',{threadId:thread.id,text:'Hello'},401);
 await buyer.post('chat/send',{threadId:thread.id,text:'Send an email to me@example.com'},400);
 const feedback={listingId:item.id,targetEmail:s.email,rating:5,review:'Helpful seller'};
 await buyer.post('feedback',feedback);await buyer.post('feedback',feedback,409);
 const commission={kind:'creator',key:s._id,budget:'Rs 200'};
 await buyer.post('bookings',{...commission,preferredDate:'2000-01-01'},400);
 await buyer.post('bookings',{...commission,referenceImage:'data:text/plain;base64,YQ=='},400);
 const request=await buyer.post('bookings',{...commission,brief:'Blue flowers',preferredDate:'2099-01-01',referenceImage:jpeg});
 const referencePath='/api/bookings/'+request.id+'/reference';
 const stranger=client();
 await stranger.post('auth/login',{email:'personal@example.com',password:signup.password});
 for(const visitor of [guest,stranger]){
   assert.equal((await visitor.get(referencePath)).status,404);
   assert.equal((await visitor.get(request.reference)).status,404);
   assert.deepEqual((await visitor.state('profiles.html')).kk_bookings,[]);
 }
 for(const viewer of [buyer,seller,staff]){
   const photo=await viewer.get(referencePath);
   assert.equal(photo.status,200);
   assert.equal(photo.headers.get('cache-control'),'private, no-store');
   assert.equal(Buffer.from(await photo.arrayBuffer()).toString('base64'),jpeg.split(',')[1]);
 }
 assert.equal((await seller.state('my-profile.html')).kk_bookings[0].brief,'Blue flowers');
 await seller.post('bookings/status',{id:request.id,status:'Accepted'});
 assert.equal((await buyer.state('my-profile.html')).kk_bookings[0].status,'Accepted');
 const mentor=await buyer.post('bookings',{kind:'mentor',key:'Aditya Verma'});await staff.post('bookings/status',{id:mentor.id,status:'Accepted'});
 const r=await buyer.post('safety/report',{reporterEmail:'buyer@campus.edu',reporterName:'Buyer',description:'A test report with sufficient detail to review.',incidentTypes:['Other']});
 await staff.post('admin/resolve',r);assert.ok((await staff.state('admin.html')).kk_safety_reports[0].resolved);
 await staff.post('admin/branding',{siteName:'Campus Arts',logoUrl:jpeg});assert.equal((await guest.state('index.html')).kk_branding.siteName,'Campus Arts');
 await seller.post('boost/order',{listingId:item.id,tier:'24h'},503);
 await seller.post('boost/points',{listingId:item.id,requestId:'test'},400);
 await stop();await start();assert.equal((await buyer.state('chat.html')).kk_chats[0].messages.length,2);
 await seller.post('auth/logout',{});await seller.post('auth/login',{email:s.email,password:'wrong'},401);await seller.post('auth/login',{email:s.email,password:signup.password});
 assert.equal((await seller.state('my-profile.html')).kk_current_user.pointsBalance,190);
 assert.ok((await staff.state('admin.html')).kk_auth_log.some(l=>l.event==='login_failed'&&l.email===s.email&&l.attempts>=1));
 // Regression checks for bio-only edits, malformed Origin, rejected listings, booking feedback, upgrades and moderation
 const badOrigin=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json',Origin:'null'},body:JSON.stringify({email:s.email,password:'x'})});
 assert.equal(badOrigin.status,403);
 await seller.post('boost/verify',{razorpay_order_id:'o',razorpay_payment_id:'p',razorpay_signature:'0'.repeat(64)},503);
 const bioEdit=await seller.post('profile/me',{bio:'Updated bio only'});
 assert.equal(bioEdit.user.bio,'Updated bio only');
 assert.ok(!bioEdit.pending);
 const rejFlagged=await seller.post('listings',{...itemData,name:'Rejected Item',imageFlags:['uniform_color']});
 await staff.post('admin/review',{id:rejFlagged.item.id,action:'rejected',note:'Blurry photo'});
 const sellerState=await seller.state('my-profile.html');
 assert.equal(sellerState.kk_current_user.pointsBalance,190);
 assert.equal(sellerState.kk_user_listings.find(i=>i.id===rejFlagged.item.id).reviewStatus,'rejected');
 const updated=await seller.post('listings/update',{id:item.id,buyPrice:350});
 assert.equal(updated.item.buyPrice,350);
 await seller.post('listings/delete',{id:rejFlagged.item.id});
 assert.ok(!(await seller.state('my-profile.html')).kk_user_listings.some(i=>i.id===rejFlagged.item.id));
 await buyer.post('feedback',{listingId:request.id,targetEmail:s.email,rating:5,review:'Great commission'});
 assert.equal((await seller.state('my-profile.html')).kk_current_user.pointsBalance,210);
 const up=await buyer.post('account/upgrade-seller',{bio:'Upgraded seller',portfolioImages:[{data:jpeg,flags:['uniform_color']}],idVerification:{file:{data:jpeg,type:'image/jpeg',name:'id.jpg'}}});
 assert.ok(up.user.roles.includes('seller'));
 const q=(await staff.state('admin.html')).kk_review_queue.find(entry=>entry.email===up.user.email);
 assert.ok(q.flags.some(f=>f.flag==='uniform_color'));
 const mod=require('../assets/js/moderation');
 assert.equal(mod.checkMessage('Jacket has a snap button').ok,true);
 assert.equal(mod.checkMessage('add me on snap').ok,false);
});
