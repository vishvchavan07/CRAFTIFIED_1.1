'use strict';
const fs=require('node:fs');
const path=require('node:path');
const domains=require('../assets/js/skills');
const directory=path.join(__dirname,'data','discovery');
const reviewPath=path.join(process.env.KALAA_DATA_DIR||path.join(__dirname,'data'),'discovery','reviews.json');
const statuses=['unreviewed','checking','reviewed','hold'];
function validate(records){
  const ids=new Set(),urls=new Set();
  const roles=new Map(domains.flatMap(d=>d.roles.map(r=>[r,d.name])));
  const text=v=>typeof v==='string'&&v.trim()&&v.length<=1000;
  const list=v=>Array.isArray(v)&&v.length<=30&&v.every(text);
  if(!Array.isArray(records)||records.length!==64)throw Error('Invalid discovery count');
  for(const r of records){
    const id=r.candidate_id;
    if(!/^craftified-discovery-in-\d{3}$/.test(id)||ids.has(id)||
       !text(r.profession)||!text(r.domain)||roles.get(r.profession)!==r.domain||
       ![r.display_name,r.reported_location,r.match_note,r.public_source_url].every(text)||
       ![r.expertise,r.suggested_service_categories,r.suggested_portfolio_requirements].every(list)||
       r.profile_type!=='external_creator_candidate'||r.publication_status!=='internal_only'||
       r.onboarding_status!=='not_contacted'||r.consent_status!=='not_obtained'||
       r.bookable!==false||r.can_receive_payments!==false||r.is_craftified_verified!==false||
       r.price_inr!==null||!Array.isArray(r.portfolio_media)||r.portfolio_media.length)
      throw Error('Invalid discovery record');
    const url=new URL(r.public_source_url);
    if(url.protocol!=='https:'||url.username||url.password||urls.has(url.href))throw Error('Invalid source');
    ids.add(id);urls.add(url.href);roles.delete(r.profession);
  }
  return records;
}
function shortlist(){
  return validate(JSON.parse(fs.readFileSync(path.join(directory,'shortlist.json'),'utf8')));
}
function load(){
  const records=shortlist();
  const reviews=fs.existsSync(reviewPath)?JSON.parse(fs.readFileSync(reviewPath,'utf8')):{};
  return {records,reviews};
}
function install(app,admin){
  // Restrict public references to this specific selection, even after a new import.
  app.get('/api/creator-sources',(req,res)=>{
    res.set('Cache-Control','no-store');
    try{
      const entries=shortlist().map(r=>[r.display_name,r.domain,r.profession,r.public_source_url]).sort();
      const digest=require('node:crypto').createHash('sha256').update(JSON.stringify(entries)).digest('hex');
      if(digest!=='a09aad484dbb47f961a30ea9e92f1435e73f76115d98eeaab3224a592757d6bb')
        return res.status(503).json({error:'Directory unavailable'});
      res.json(entries.map(([name,domain,profession,url])=>({name,domain,profession,url})));
    }catch{return res.status(503).json({error:'Directory unavailable'});}
  });
  const route='/api/admin/creator-discovery';
  function guard(req,res,next){
    res.set('Cache-Control','private, no-store');
    admin(req);
    try{res.locals.discovery=load();}
    catch{return res.status(503).json({error:'Creator research is unavailable. Check the private import.'});}
    next();
  }
  app.get(route,guard,(req,res)=>{
    const {records,reviews}=res.locals.discovery;
    res.json(records.map(r=>({...r,review:reviews[r.candidate_id]||{status:'unreviewed',note:''}})));
  });
  app.post(route,guard,(req,res)=>{
    const {records,reviews}=res.locals.discovery;
    const {id,status,note,revision}=req.body||{};
    if(!records.some(r=>r.candidate_id===id)||!statuses.includes(status)||typeof note!=='string'||note.length>1000)
      return res.status(400).json({error:'Check the review fields.'});
    if(revision!==(reviews[id]?.revision||0))return res.status(409).json({error:'Review changed. Reload before saving.'});
    reviews[id]={status,note:note.trim(),revision:revision+1,updated:new Date().toISOString()};
    const tmp=reviewPath+'.'+process.pid+'.tmp';
    fs.mkdirSync(path.dirname(reviewPath),{recursive:true,mode:0o700});
    fs.writeFileSync(tmp,JSON.stringify(reviews),{mode:0o600});
    fs.renameSync(tmp,reviewPath);
    res.json(reviews[id]);
  });
}
module.exports={validate,install};
