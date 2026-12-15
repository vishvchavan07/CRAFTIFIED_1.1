'use strict';
const path=require('node:path');
const fs=require('node:fs');
const crypto=require('node:crypto');
const express=require('express');
const {rateLimit}=require('express-rate-limit');
require('dotenv').config({path:path.join(__dirname,'.env')});
const {db,get,all,put,del,atomic,fail,media}=require('./store');
const moderation=require('../assets/js/moderation');
const artwork=require('./artwork');
let revision=crypto.randomUUID();
const uploads=new Set(['auth/signup','account/upgrade-seller','profile/me','profiles','listings']);
const root=path.join(__dirname,'..');
const app=express();
const id=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
const adminPin=process.env.ADMIN_PIN || crypto.randomBytes(9).toString('hex');
const port=Number(process.env.PORT || 5000);
const host=process.env.HOST || '127.0.0.1';
app.disable('x-powered-by');
app.use((req,res,next)=>{
  res.set({'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'same-origin','X-Frame-Options':'DENY'});
  if(req.method==='POST'){
    let originHost=null;
    if(req.headers.origin){
      try{originHost=new URL(req.headers.origin).host;}
      catch{return res.status(403).json({error:'Use the form on this site.'});}
    }
    if(!req.is('application/json')||(originHost!==null&&originHost!==req.headers.host))return res.status(403).json({error:'Use the form on this site.'});
  }
  next();
});
app.use(express.json({limit:'32mb'}));
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
function session(req,key) {
  const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(key+'='))?.slice(key.length+1);
  return token ? db.prepare('SELECT account FROM sessions WHERE token=? AND expires>?').get(digest(token),Date.now())?.account : null;
}
function issue(res,key,account,remember=false) {
  const token=crypto.randomBytes(32).toString('hex'), ttl=(remember?30:1)*86400000;
  db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),account,Date.now()+ttl);
  res.cookie(key,token,{httpOnly:true,sameSite:'strict',secure:process.env.COOKIE_SECURE==='true',...(remember?{maxAge:ttl}:{})});
}
function logout(req,res,key) {
  const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(key+'='))?.slice(key.length+1);
  if(token) db.prepare('DELETE FROM sessions WHERE token=?').run(digest(token));
  res.clearCookie(key);
}
const user=req=>get('users',session(req,'kk_session')||'') || fail('Please log in to continue.',401);
function admin(req) { if(session(req,'kk_staff')!=='staff') fail('Administrator sign-in required.',403); }
function str(value,max=300,required=false) {
  if(value==null) value='';
  if(typeof value!=='string'||value.length>max || (required&&!value.trim())) fail('Check the required fields and their length.');
  return value.trim();
}
function email(value) {
  const s=str(value,254,true).toLowerCase();
  if(!/^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(s)) fail('Enter a valid email address.');
  return s;
}
const safeUser=({hash,salt,idVerification,...u})=>u;
const publiclyVisible=u=>u.roles.includes('seller')&&u.reviewStatus==='approved';
function log(event,account,extra={}) {put('log',id(),{event,email:account,ts:now(),...extra});}
function review(u) {
  u.verifiedBadge=false; u.reviewStatus='pending';
  put('queue',u._id,{id:u._id,userId:u._id,type:'portfolio',name:u.name,email:u.email,roles:u.roles,portfolio:u.portfolio,flags:u.portfolioImages.flatMap((img,imageIndex)=>(img.flags||[]).map(flag=>({imageIndex,flag}))),status:'pending',queuedAt:now()});
}
function images(values,u,b) {
  if(!Array.isArray(values)||values.length>12) fail('Choose up to 12 portfolio images.');
  return values.map(img=>artwork.save(img,u,b));
}
function checkVersion(u){
  const previous=u.versionId&&get('queue',u.versionId);
  if(previous&&['pending','hold'].includes(previous.status))fail('Your last update is still under review.',409);
}
function stage(u,portfolio,draft){
  checkVersion(u);
  const key=id();
  put('queue',key,{id:key,userId:u._id,type:'version',email:u.email,name:u.name,roles:u.roles,
    portfolio,draft,status:'pending',queuedAt:now(),
    flags:portfolio.images.flatMap((img,imageIndex)=>img.flags.map(flag=>({flag,imageIndex})))});
  u.versionId=key;
  put('users',u.email,u);
  return {pending:true,user:safeUser(u)};
}
function cleanImage({data,disclosure}){return {data,disclosure};}
function ownerReview(u){
  const q=u?.versionId&&get('queue',u.versionId);
  return q?{status:q.status,note:q.note||'',images:q.status==='approved'?[]:q.portfolio.images.map(cleanImage)}:null;
}
function ownerListing(req,listingId) {
  const u=user(req),item=get('listings',str(listingId,180,true));
  if(!item||item.sellerContact!==u.email||!item.imageApproved) fail('Choose an approved listing from your profile.',403);
  return {u,item};
}
const limited=rateLimit({windowMs:15*60*1000,limit:30,skipSuccessfulRequests:true,message:{error:'Too many attempts. Try again later.'}});
app.use(['/api/auth/login','/api/auth/signup','/api/admin/login'],limited);
function post(route,handler) {
  app.post('/api/'+route,async(req,res,next)=>{
    try{
      const body=req.body||{};
      if(uploads.has(route)){
        if(route!=='auth/signup'){
          const account=user(req);
          if(!['profile/me','account/upgrade-seller'].includes(route)&&!publiclyVisible(account))fail('An approved seller account is required.',403);
        }
        await artwork.prepare(route,body);
      }
      const result=atomic(()=>handler(req,res,body));
      if(uploads.has(route)||['admin/review','admin/resolve','admin/branding','bookings','bookings/status','boost/points','feedback','listings/update','listings/delete'].includes(route))revision=id();
      res.json(result??{ok:true});
    }catch(e){next(e);}
  });
}
post('auth/signup',(req,res,b)=>{
  const account=email(b.email),password=b.password;
  if(typeof password!=='string'||password.length<8||password.length>256) fail('Use a password between 8 and 256 characters.');
  if(get('users',account)) fail('This email is already registered.',409);
  const roles=['buyer','seller'].filter(r=>Array.isArray(b.roles)&&b.roles.includes(r));
  if(!roles.length) fail('Select an account role.');
  const seller=roles.includes('seller'), name=str(b.name,100,true);
  const salt=crypto.randomBytes(16).toString('hex');
  const u={_id:id(),name,fullName:name,email:account,college:str(b.college,200),year:str(b.year),roles,
    salt,hash:crypto.scryptSync(password,salt,64).toString('hex'),bio:str(b.bio,2000,seller),emergencyContact:{name:str(b.emergencyContact?.name),phone:str(b.emergencyContact?.phone,40)},
    verifiedBadge:!seller,reviewStatus:'approved',pointsBalance:50,portfolioImages:[],createdAt:now()};
  if(seller) {
    u.portfolioImages=images(b.portfolioImages,u,b);
    if(!u.portfolioImages.length) fail('Upload your portfolio.');
    const file=b.idVerification?.file,link=str(b.portfolio?.link,500);
    if(link&&!/^https?:\/\/[^\s"'<>]+$/i.test(link)) fail('Use an http or https portfolio link.');
    u.idVerification={file:{data:media(file?.data,true),type:str(file?.type),name:str(file?.name)}};
    u.portfolio={bio:u.bio,link,images:u.portfolioImages}; review(u);
  }
  put('users',account,u);log('signup',account,{roles});issue(res,'kk_session',account);
  return {user:safeUser(u)};
});
app.post('/api/auth/login',(req,res,next)=>{
  try{
    const b=req.body||{},account=email(b.email),u=get('users',account);
    const ok=typeof b.password==='string'&&b.password.length<=256&&!!u&&crypto.timingSafeEqual(crypto.scryptSync(b.password,u.salt,64),Buffer.from(u.hash,'hex'));
    if(!ok){
      const prior=all('log').filter(l=>l.event==='login_failed'&&l.email===account&&Date.parse(l.ts)>Date.now()-900000).length;
      log('login_failed',account,{roles:u?.roles||[],attempts:prior+1});
      fail('Incorrect email or password.',401);
    }
    const result=atomic(()=>{issue(res,'kk_session',account,b.remember===true);log('login',account,{roles:u.roles});return {user:safeUser(u)};});
    res.json(result);
  }catch(e){next(e);}
});
post('auth/logout',(req,res)=>logout(req,res,'kk_session'));
post('admin/login',(req,res,b)=>{if(!crypto.timingSafeEqual(Buffer.from(digest(str(b.pin))),Buffer.from(digest(adminPin)))) fail('Incorrect administrator PIN.',403);issue(res,'kk_staff','staff');});
post('admin/logout',(req,res)=>logout(req,res,'kk_staff'));
post('profile/me',(req,res,b)=>{
  const u=user(req);
  const bio=b.bio===undefined?u.bio:str(b.bio,2000);
  const next=b.images===undefined?u.portfolioImages:images(b.images,u,b);
  if(u.roles.includes('seller')){
    if(!next.length)fail('Keep at least one artwork in your seller portfolio.');
    const portfolio={...u.portfolio,bio,images:next};
    if(publiclyVisible(u)){
      if(next.some(i=>i.fresh))return stage(u,portfolio);
      const clean=next.map(cleanImage);
      const removed=u.portfolioImages.filter(i=>!clean.some(n=>n.data===i.data));
      u.bio=bio;u.portfolioImages=clean;u.portfolio={...portfolio,images:clean};
      const p=get('profiles',u.email);
      if(p){
        p.bio=bio;
        p.gallery=(p.gallery||[]).filter(g=>!removed.some(i=>i.data===g.src));
        put('profiles',u.email,p);
      }
      put('users',u.email,u);return {user:safeUser(u)};
    }
    u.bio=bio;u.portfolioImages=next;u.portfolio=portfolio;review(u);
  }else{
    u.bio=bio;
    if(b.images!==undefined){u.portfolioImages=next.map(cleanImage);artwork.publish(next,u.email);}
  }
  put('users',u.email,u);return {user:safeUser(u)};
});
post('account/upgrade-seller',(req,res,b)=>{
  const u=user(req);
  if(u.roles.includes('seller'))fail('Your account already includes the seller role.',409);
  const bio=str(b.bio,2000,true);
  const imgs=images(b.portfolioImages,u,b);
  if(!imgs.length)fail('Upload at least one portfolio image.');
  const file=b.idVerification?.file,link=str(b.portfolio?.link,500);
  if(link&&!/^https?:\/\/[^\s"'<>]+$/i.test(link))fail('Use an http or https portfolio link.');
  u.roles=[...new Set([...u.roles,'seller'])];
  u.bio=bio;u.portfolioImages=imgs;
  u.idVerification={file:{data:media(file?.data,true),type:str(file?.type),name:str(file?.name)}};
  u.portfolio={bio,link,images:imgs};
  review(u);
  put('users',u.email,u);log('upgrade_seller',u.email,{roles:u.roles});
  return {user:safeUser(u)};
});
post('profiles',(req,res,b)=>{
  const u=user(req);
  if(!publiclyVisible(u)) fail('An approved seller account is required to publish a creator profile.',403);
  const min=Number(b.priceRange?.min),max=Number(b.priceRange?.max);
  if(!Number.isFinite(min)||!Number.isFinite(max)||min<0||max<min) fail('Check the minimum and maximum prices.');
  checkVersion(u);
  const works=images(b.gallery||[],u,b);
  const portrait=b.image&&!b.image.startsWith('assets/')?artwork.save(b.image,u,b):null;
  const files=portrait?[...works,portrait]:works;
  const gallery=works.map((g,i)=>({title:'Work '+(i+1),src:g.data,disclosure:g.disclosure}));
  const draft={id:u._id,email:u.email,name:str(b.name,100,true),title:str(b.title,150,true),bio:str(b.bio,2000,true),story:str(b.story,4000),location:str(b.location,120)||str(b.college),college:str(b.college),branch:str(b.branch),year:str(b.year),image:portrait?portrait.data:'assets/images/craftified-wordmark.png',gallery,roles:(b.roles||[]).slice(0,8).map(v=>str(v,80)),negotiable:!!b.negotiable,hobbies:(b.hobbies||[]).slice(0,20).map(h=>str(h,80)),priceRange:{min,max,defaultValue:min},verifiedBadge:true,disclosure:files.some(i=>i.disclosure==='assisted')?'assisted':'unspecified'};
  if(files.some(i=>i.fresh))return stage(u,{bio:draft.bio,images:files},draft);
  put('profiles',u.email,draft);
});
post('listings',(req,res,b)=>{
  const u=user(req);
  if(!publiclyVisible(u)) fail('Your seller account must be approved before listing an item.',403);
  const mode=b.listingType,buy=mode==='Rent Only'?0:(Number(b.buyPrice)||0),rent=mode==='Sell Only'?0:(Number(b.rentPrice)||0);
  if(!['Sell Only','Rent Only','Both'].includes(mode)||!Number.isFinite(buy)||!Number.isFinite(rent)||(mode!=='Rent Only'&&buy<=0)||(mode!=='Sell Only'&&rent<=0)) fail('Enter a positive price for each selected option.');
  const files=images([b.image,...(b.alternateImage?[b.alternateImage]:[])],u,b);
  const item={id:id(),name:str(b.name,150,true),description:str(b.description,5000,true),size:str(b.size),category:str(b.category,80,true),location:str(b.location,120),condition:str(b.condition),seller:u.name,sellerContact:u.email,sellerYear:str(b.sellerYear),college:u.college,listingType:mode,buyPrice:buy,rentPrice:rent,price:mode==='Rent Only'?'Rent at ₹'+rent+' per day':'Buy at ₹'+buy,alternate:mode==='Both'?'Rent at ₹'+rent+' per day':'',image:files[0].data,alternateImage:files[1]?.data||null,disclosure:files.some(i=>i.disclosure==='assisted')?'assisted':'unspecified',imageHash:str(b.imageHash),imageFlags:(b.imageFlags||[]).slice(0,12).map(f=>str(typeof f==='string'?f:f.flag)),isUserListing:true,negotiable:!!b.negotiable,listedAt:now()};
  item.imageFlags.push(...files.flatMap(i=>i.flags));
  item.imageApproved=!item.imageFlags.length;
  item.reviewStatus=item.imageApproved?'approved':'pending';
  if(item.imageApproved){artwork.publish(files,u.email);item.listingReward=true;u.pointsBalance+=10;}
  if(!item.imageApproved) put('queue',item.id,{id:item.id,type:'listing',listingId:item.id,email:u.email,name:u.name,roles:u.roles,listingSnapshot:item,checks:files,flags:item.imageFlags.map(flag=>({flag})),queuedAt:now(),status:'pending'});
  put('listings',item.id,item);put('users',u.email,u);return {item};
});
post('listings/update',(req,res,b)=>{
  const u=user(req),item=get('listings',str(b.id,180,true));
  if(!item||item.sellerContact!==u.email)fail('Choose one of your listings.',403);
  if(b.name!==undefined)item.name=str(b.name,150,true);
  if(b.description!==undefined)item.description=str(b.description,5000,true);
  if(b.location!==undefined)item.location=str(b.location,120);
  if(b.condition!==undefined)item.condition=str(b.condition,60,true);
  if(b.negotiable!==undefined)item.negotiable=!!b.negotiable;
  const mode=b.listingType??item.listingType;
  const buy=b.buyPrice===undefined?item.buyPrice:(Number(b.buyPrice)||0);
  const rent=b.rentPrice===undefined?item.rentPrice:(Number(b.rentPrice)||0);
  if(!['Sell Only','Rent Only','Both'].includes(mode)||!Number.isFinite(buy)||!Number.isFinite(rent)||(mode!=='Rent Only'&&buy<=0)||(mode!=='Sell Only'&&rent<=0))fail('Enter a positive price for each selected option.');
  item.listingType=mode;
  item.buyPrice=mode==='Rent Only'?0:buy;
  item.rentPrice=mode==='Sell Only'?0:rent;
  item.price=mode==='Rent Only'?'Rent at ₹'+item.rentPrice+' per day':'Buy at ₹'+item.buyPrice;
  item.alternate=mode==='Both'?'Rent at ₹'+item.rentPrice+' per day':'';
  return {item:put('listings',item.id,item)};
});
post('listings/delete',(req,res,b)=>{
  const u=user(req),listingId=str(b.id,180,true),item=get('listings',listingId);
  if(!item||item.sellerContact!==u.email)fail('Choose one of your listings.',403);
  del('listings',listingId);
  const q=get('queue',listingId);
  if(q&&q.type==='listing')del('queue',listingId);
  return {deleted:listingId};
});
post('admin/review',(req,res,b)=>{
  admin(req);const q=get('queue',str(b.id)),action=b.action,note=str(b.note,500);
  if(!q||!['hold','approved','rejected'].includes(action)) fail('Invalid review.');
  if(['approved','rejected'].includes(q.status)) fail('This review has already been completed.',409);
  if(note)q.note=note;
  if(action==='approved')artwork.publish(q.checks||q.portfolio?.images,q.email);
  if(q.type==='version'){
    const u=get('users',q.email);
    if(!u||u.versionId!==q.id||!publiclyVisible(u))fail('This update is no longer current.',409);
    if(action==='approved'){
      if(q.draft)put('profiles',q.email,q.draft);
      else{
        const p=get('profiles',q.email);
        const next=q.portfolio.images.map(cleanImage);
        if(p){
          p.bio=q.portfolio.bio;
          const removed=u.portfolioImages.filter(i=>!next.some(n=>n.data===i.data));
          p.gallery=p.gallery.filter(g=>!removed.some(i=>i.data===g.src));
          let nextWorkNum=Math.max(0,...p.gallery.map(g=>Number(/^Work (\d+)$/.exec(g.title||'')?.[1]||0)))+1;
          for(const i of next)if(!u.portfolioImages.some(old=>old.data===i.data)&&!p.gallery.some(g=>g.src===i.data))
            p.gallery.push({src:i.data,title:'Work '+(nextWorkNum++),disclosure:i.disclosure});
          put('profiles',q.email,p);
        }
        u.bio=q.portfolio.bio;u.portfolioImages=next;u.portfolio={...q.portfolio,images:next};put('users',q.email,u);
      }
    }
  }else if(q.type==='listing'){
    const item=get('listings',q.listingId);
    if(item){
      item.imageApproved=action==='approved';item.reviewStatus=action;
      if(note)item.reviewNote=note;
      if(item.imageApproved&&!item.listingReward){
        const seller=get('users',item.sellerContact);
        if(seller){seller.pointsBalance+=10;put('users',seller.email,seller);}
        item.listingReward=true;
      }
      put('listings',item.id,item);
    }
  }
  else {const u=get('users',q.email);u.reviewStatus=action;u.verifiedBadge=action==='approved';
    if(note)u.reviewNote=note;
    if(u.verifiedBadge&&u.portfolioImages?.some(i=>i.fresh)){
      u.portfolioImages=u.portfolioImages.map(cleanImage);u.portfolio.images=u.portfolioImages;
    }
    if(u.verifiedBadge&&!u.verificationReward){u.pointsBalance+=100;u.verificationReward=true;}put('users',u.email,u);}
  q.status=action;put('queue',q.id,q);
});
post('safety/report',(req,res,b)=>{
 const report={id:id(),reporterName:str(b.reporterName,120,true),reporterEmail:email(b.reporterEmail),description:str(b.description,5000,true),incidentTypes:(b.incidentTypes||[]).map(t=>str(t,80)),reportedName:str(b.reportedName),reportedEmail:str(b.reportedEmail),location:str(b.location),date:str(b.date),emergencyContact:{name:str(b.emergencyContact?.name),phone:str(b.emergencyContact?.phone)},resolved:false,submittedAt:now()};
 if(report.description.length<30||!report.incidentTypes.length) fail('Choose an incident and add at least 30 characters of detail.');
 put('reports',report.id,report);return {id:report.id};
});
post('admin/resolve',(req,res,b)=>{admin(req);const r=get('reports',str(b.id));if(!r)fail('Report not found.',404);r.resolved=true;r.resolvedAt=now();put('reports',r.id,r);});
post('admin/branding',(req,res,b)=>{
 admin(req);const value={siteName:str(b.siteName,80)};
 for(const key of ['logoUrl','faviconUrl']) if(b[key]) value[key]=media(b[key]);
 put('settings','branding',value);return value;
});
function member(t,u) {return t&&(t.buyerEmail===u.email||t.sellerEmail===u.email);}
post('chat/open',(req,res,b)=>{
 const u=user(req),item=get('listings',str(b.listingId));
 if(!item?.imageApproved) fail('Chat is available for published student listings.',404);
 if(u.email===item.sellerContact) fail('Choose another seller’s listing.');
 const key=digest(JSON.stringify([item.id,u.email]));
 return get('threads',key)||put('threads',key,{id:key,listingId:item.id,buyerEmail:u.email,sellerEmail:item.sellerContact,messages:[],lastUpdated:now()});
});
post('chat/send',(req,res,b)=>{
 const u=user(req),t=get('threads',str(b.threadId));if(!member(t,u)) fail('Conversation unavailable.',403);
 const text=str(b.text,2000,true),check=moderation.checkMessage(text);if(!check.ok)fail(check.reason);
 if(t.messages.filter(m=>m.sender===u.email&&Date.parse(m.ts)>Date.now()-86400000).length>=25)fail('Daily conversation limit reached.',429);
 t.lastUpdated=now();t.messages.push({sender:u.email,text,ts:t.lastUpdated});return put('threads',t.id,t);
});
app.get('/api/chat/threads',(req,res)=>{const u=user(req);res.set('Cache-Control','no-store').json(all('threads').filter(t=>member(t,u)));});
post('feedback',(req,res,b)=>{
 const u=user(req),target=email(b.targetEmail),rating=Number(b.rating),listingId=str(b.listingId);
 if(!Number.isInteger(rating)||rating<1||rating>5)fail('Select a rating from 1 to 5.');
 let key=id();
 if(target!=='platform@kalaakart.edu'){
   const hasThread=all('threads').some(t=>member(t,u)&&target!==u.email&&[t.buyerEmail,t.sellerEmail].includes(target)&&t.listingId===listingId);
   const hasBooking=all('bookings').some(bk=>bk.status==='Accepted'&&target!==u.email&&((bk.requester===u.email&&bk.owner===target)||(bk.owner===u.email&&bk.requester===target))&&bk.id===listingId);
   if(!hasThread&&!hasBooking) fail('Choose a conversation or accepted booking from your account.',403);
   key=digest(JSON.stringify([u.email,target,listingId]));if(get('feedback',key))fail('You have already reviewed this transaction.',409);
   if(rating>=4&&!b.isDispute){const peer=get('users',target);if(peer){peer.pointsBalance+=20;put('users',target,peer);}}
 }
 put('feedback',key,{id:key,targetEmail:target,raterEmail:u.email,listingId,rating,review:str(b.review,4000),isDispute:!!b.isDispute,date:now()});
});
const catalogue=require('../assets/js/data');
function bookingTarget(kind,key) {
 if(kind==='mentor') return catalogue.mentors.find(m=>m.name===key);
 if(kind==='item') return catalogue.marketplace.find(i=>i.name===key);
 if(kind==='creator'){
   const preset=[...catalogue.featuredProfiles,...catalogue.extraProfiles].find(p=>p.id===key);
   if(preset)return preset;
   const seller=all('users').find(u=>publiclyVisible(u)&&u._id===key);
   if(seller)return {name:seller.name,email:seller.email,owner:seller.email};
 }
 fail('Booking target is unavailable.',404);
}
function commissionDetails(body) {
  const brief = str(body.brief, 1200);
  const due = str(body.preferredDate, 10);
  if (due) {
    const date = new Date(due);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || !Number.isFinite(date.getTime()) ||
        date.toISOString().slice(0, 10) !== due ||
        due < new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Kolkata'}).format(new Date())) {
      fail('Choose a valid upcoming date.');
    }
  }
  const details = {};
  if (brief) details.brief = brief;
  if (due) details.preferredDate = due;
  if (body.referenceImage) {
    if (typeof body.referenceImage !== 'string' || !/^data:image\/(jpeg|webp|png);base64,/.test(body.referenceImage)) {
      fail('Choose a JPEG, PNG or WebP reference image.');
    }
    details.reference = media(body.referenceImage, true);
  }
  return details;
}
post('bookings',(req,res,b)=>{
 const u=user(req),kind=str(b.kind),target=bookingTarget(kind,str(b.key)),budget=str(b.budget,80);
 if(target.owner===u.email)fail('Choose a different creator.');
 const reqId=digest(JSON.stringify([u.email,kind,b.key]));
 const old=get('bookings',reqId);if(old?.status==='Requested')return old;
 const details = kind === 'creator' ? commissionDetails(b) : {};
 return put('bookings',reqId,{id:reqId,kind,name:target.name,requester:u.email,owner:target.owner||null,budget,status:'Requested',createdAt:now(),...details});
});
app.get('/api/bookings/:id/reference', (req, res) => {
  const booking = get('bookings', req.params.id);
  const account = session(req, 'kk_session');
  const staff = session(req, 'kk_staff') === 'staff';
  if (!booking?.reference || (!staff && (!account || (account !== booking.owner && account !== booking.requester)))) {
    return res.sendStatus(404);
  }
  const file = db.prepare('SELECT mime, bytes FROM media WHERE id=? AND private=1').get(booking.reference.slice(7));
  if (!file) return res.sendStatus(404);
  res.set({'Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'; sandbox"})
    .type(file.mime).send(Buffer.from(file.bytes));
});
post('bookings/status',(req,res,b)=>{
 const entry=get('bookings',str(b.id));if(!entry)fail('Request not found.',404);
 const isStaff=session(req,'kk_staff')==='staff';
 const actorEmail=isStaff?'':user(req).email;
 if(b.status==='Cancelled'){
  if(!isStaff&&actorEmail!==entry.requester)fail('Access denied.',403);
  if(!['Requested','Accepted'].includes(entry.status))fail('This request cannot be cancelled.',409);
  entry.status='Cancelled';put('bookings',entry.id,entry);return;
 }
 if(!isStaff&&(!entry.owner||actorEmail!==entry.owner))fail('Access denied.',403);
 if(!['Accepted','Declined'].includes(b.status)||entry.status!=='Requested')fail('This request cannot be updated.',409);
 entry.status=b.status;put('bookings',entry.id,entry);
});
const tiers={'24h':{rupees:99,hours:24},'3d':{rupees:199,hours:72},'7d':{rupees:299,hours:168}};
function boost(item,tier,method,key) {
 const old=get('boosts',key);if(old)return old;
 const end=Math.max(Date.now(),...all('boosts').filter(b=>b.listingId===item.id).map(b=>Date.parse(b.expiresAt)));
 return put('boosts',key,{id:key,listingId:item.id,sellerEmail:item.sellerContact,tier,method,revenue:method==='points'?0:tiers[tier].rupees,purchasedAt:now(),expiresAt:new Date(end+tiers[tier].hours*3600000).toISOString()});
}
post('boost/points',(req,res,b)=>{
 const {u,item}=ownerListing(req,b.listingId);
 const key='points:'+u._id+':'+str(b.requestId,100,true);
 if(get('boosts',key)) return get('boosts',key);
 if(u.pointsBalance<500)fail('A 24-hour boost costs 500 points.');
 u.pointsBalance-=500;put('users',u.email,u);return boost(item,'24h','points',key);
});
const keyId=process.env.RAZORPAY_KEY_ID,secret=process.env.RAZORPAY_KEY_SECRET;
async function gateway(endpoint,body) {
 if(!keyId||!secret)fail('Paid checkout has not been configured.',503);
 const r=await fetch('https://api.razorpay.com/v1/'+endpoint,{method:body?'POST':'GET',headers:{Authorization:'Basic '+Buffer.from(keyId+':'+secret).toString('base64'),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
 if(!r.ok)fail('Payment provider unavailable. Please try again.',502);return r.json();
}
app.post('/api/boost/order',async(req,res,next)=>{try{
 const {item}=ownerListing(req,req.body.listingId),tier=req.body.tier;
 if(!Object.hasOwn(tiers,tier))fail('Invalid boost tier.');
 const order=await gateway('orders',{amount:tiers[tier].rupees*100,currency:'INR',receipt:id()});
 put('orders',order.id,{listingId:item.id,tier,owner:item.sellerContact,amount:order.amount});
 res.json({orderId:order.id,key:keyId,amount:order.amount});
}catch(e){next(e);}});
app.post('/api/boost/verify',async(req,res,next)=>{try{
 if(!keyId||!secret)fail('Paid checkout has not been configured.',503);
 const u=user(req),b=req.body,orderId=str(b.razorpay_order_id,100,true),order=get('orders',orderId);
 if(!order||order.owner!==u.email)fail('Unknown checkout.',403);
 const paymentId=str(b.razorpay_payment_id,100,true);
 const expected=crypto.createHmac('sha256',secret).update(orderId+'|'+paymentId).digest('hex');
 if(!/^[a-f0-9]{64}$/.test(b.razorpay_signature)||!crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(b.razorpay_signature)))fail('Invalid payment confirmation.');
 const p=await gateway('payments/'+encodeURIComponent(paymentId));
 if(p.status!=='captured'||p.currency!=='INR'||p.amount!==order.amount||p.order_id!==orderId)fail('Payment has not been captured. Retry verification shortly.',409);
 const result=atomic(()=>boost(get('listings',order.listingId),order.tier,'razorpay',orderId));
 revision=id();
 res.json(result);
}catch(e){next(e);}});
function snapshot(req,page) {
 const account=session(req,'kk_session'),u=account&&get('users',account),staff=session(req,'kk_staff')==='staff';
 const dashboard=staff&&page==='admin.html';
 const users=all('users');
 const sellers=users.filter(publiclyVisible);
 const publicSeller=v=>({_id:v._id,name:v.name,fullName:v.name,bio:v.bio,email:v.email,college:v.college,roles:v.roles,portfolioImages:v.portfolioImages,verifiedBadge:v.verifiedBadge,reviewStatus:v.reviewStatus});
 const data={revision,kk_update:page==='my-profile.html'?ownerReview(u):null,kk_profile_editor:page==='create-profile.html'&&u?get('profiles',u.email)||null:null,kk_current_user:u?safeUser(u):null,kk_user_email:u?.email||null,kk_user_logged_in:u?'true':'false',kk_users:dashboard?users.map(v=>({...safeUser(v),idVerification:v.idVerification})):sellers.map(publicSeller),
 kk_user_profiles:all('profiles').filter(p=>sellers.some(s=>s.email===p.email)),kk_user_listings:all('listings').filter(i=>i.imageApproved||i.sellerContact===account||dashboard),
 kk_boosts:all('boosts'),kk_branding:get('settings','branding')||{},kk_feedback:all('feedback').filter(f=>dashboard||f.targetEmail!=='platform@kalaakart.edu'&&!f.isDispute).map(f=>dashboard?f:{targetEmail:f.targetEmail,rating:f.rating}),staff,
 kk_bookings:all('bookings').filter(b=>dashboard||(u&&(b.requester===account||b.owner===account))),paymentsAvailable:!!(keyId&&secret)};
 if(['messages.html','chat.html'].includes(page))data.kk_chats=u?all('threads').filter(t=>member(t,u)):[];
 if(dashboard)Object.assign(data,{kk_review_queue:all('queue'),kk_safety_reports:all('reports'),kk_auth_log:all('log')});
 return data;
}
app.get('/api/live',(req,res)=>{
  const page=req.query.page;
  res.set('Cache-Control','private, no-store');
  if(!['admin.html','profiles.html','index.html','marketplace.html','my-profile.html'].includes(page))return res.sendStatus(404);
  if(req.query.revision===revision)return res.status(204).end();
  const state=snapshot(req,page);
  const keys=['revision','kk_user_email','staff','kk_users','kk_user_profiles','kk_user_listings','kk_boosts'];
  if(page==='admin.html'&&state.staff)keys.push('kk_review_queue','kk_safety_reports','kk_auth_log','kk_bookings','kk_feedback');
  if(page==='my-profile.html')keys.push('kk_current_user','kk_update','kk_bookings');
  res.json(Object.fromEntries(keys.map(k=>[k,state[k]])));
});
require('./discovery').install(app,admin);
app.get('/api/health',(req,res)=>res.json({status:'ok',database:'sqlite'}));
app.get('/media/:id',(req,res)=>{
 const file=db.prepare('SELECT * FROM media WHERE id=?').get(req.params.id);
 if(!file||(file.private&&session(req,'kk_staff')!=='staff'&&!(file.private===2&&artwork.owns(req.params.id,session(req,'kk_session')))))return res.sendStatus(404);
 res.set({'Cache-Control':file.private?'no-store':'public, max-age=86400','Content-Security-Policy':"default-src 'none'; sandbox"}).type(file.mime).send(Buffer.from(file.bytes));
});
app.use('/assets',express.static(path.join(root,'assets')));
const pagesDir=path.join(__dirname,'pages');
const pages=new Set(fs.readdirSync(pagesDir).filter(f=>f.endsWith('.html')));
app.get(['/', '/:page'],(req,res,next)=>{
 const page=req.params.page||'index.html';if(!pages.has(page))return next();
 const requiresAccount=['chat.html','messages.html','feedback.html','boost.html'].includes(page);
 if(requiresAccount && !session(req,'kk_session')) return res.redirect('/login.html?redirect='+encodeURIComponent(req.originalUrl));
 if(page==='chat.html' && !req.query.t) return res.redirect('/messages.html');
 if(page==='boost.html'){
   const item=typeof req.query.id==='string' && get('listings',req.query.id);
   if(!item || item.sellerContact!==session(req,'kk_session') || !item.imageApproved) return res.redirect('/my-profile.html#myListingsContainer');
 }
 const data=JSON.stringify(snapshot(req,page)).replace(/</g,'\\u003c');
 const html=fs.readFileSync(path.join(pagesDir,page),'utf8').replace(/<head[^>]*>/i,match=>match+'<script type="application/json" id="kk-state">'+data+'</script><script src="/assets/js/api.js"></script><script defer src="/assets/js/live.js"></script>');
 res.set('Cache-Control','private, no-store').type('html').send(html);
});
app.use((req,res)=>res.status(404).json({error:'Not found.'}));
app.use((err,req,res,next)=>{if(!err.status)console.error(err);res.status(err.status||500).json({error:err.status?err.message:'Unable to complete the request.'});});
const { spawn } = require('node:child_process');
const autoOpen = process.argv.includes('--open');
const server = require('node:http').createServer(app);
server.on('error', error => {
  if(error.code === 'EADDRINUSE' && autoOpen && port !== 0 && !server.retriedPort){
    server.retriedPort = true;
    console.log('Port '+port+' is in use. Choosing a free port.');
    server.listen(0,host);
    return;
  }
  console.error('KalaaKart could not start: '+error.message);
  process.exitCode=1;
});
server.on('listening', () => {
  const localHost=host==='0.0.0.0'||host==='::'?'127.0.0.1':host;
  const url='http://'+(localHost.includes(':')?'['+localHost+']':localHost)+':'+server.address().port;
  console.log('KalaaKart is running at '+url);
  if(!process.env.ADMIN_PIN) console.log('Administrator PIN for this run: '+adminPin);
  if(autoOpen && process.platform==='win32'){
    const browser=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore',windowsHide:true});
    browser.on('error',()=>console.log('Open the address above in your browser.'));
    browser.unref();
  }
});
artwork.indexExisting().then(()=>server.listen(port,host)).catch(error=>{console.error(error);process.exitCode=1;});
