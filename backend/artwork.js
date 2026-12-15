'use strict';
const sharp=require('sharp');
const crypto=require('node:crypto');
const {db,fail,get,all}=require('./store');
const prepared=Symbol('local image checks');
db.exec(`CREATE TABLE IF NOT EXISTS artwork_checks(
 media_id TEXT PRIMARY KEY, owner TEXT NOT NULL, digest TEXT NOT NULL, visual TEXT NOT NULL,
 disclosure TEXT NOT NULL, evidence TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS artwork_digest ON artwork_checks(digest)`);

async function provenance(bytes,mimeType){
  let evidence='No embedded credentials';
  let source='';
  if(bytes.includes('c2pa')||bytes.includes('C2PA')){
    try{
      const {Reader,Context}=require('@contentauth/c2pa-node');
      const reader=await Reader.fromAsset({buffer:bytes,mimeType},new Context({
        verify:{remoteManifestFetch:false,ocspFetch:false,verifyTrust:true,verifyAfterReading:true}
      }));
      if(reader){
        const store=reader.json();
        evidence='C2PA '+(store.validation_state||store.validationState||'unverified');
        source=JSON.stringify(reader.getActive()?.assertions||[]);
      }else evidence='C2PA unavailable';
    }catch{evidence='C2PA unreadable';}
  }
  // Unsigned metadata is a review hint only. A missing signal proves nothing.
  const text=source+' '+bytes.toString('latin1');
  const signal=/\btrainedAlgorithmicMedia\b/i.test(text)?'Generated media metadata':
    /compositeWithTrainedAlgorithmicMedia|stable diffusion|midjourney|dall-e|generative fill/i.test(text)?'AI editing metadata':'';
  return {evidence,signal};
}
async function inspect(bytes,mime){
  const image=sharp(bytes,{limitInputPixels:32000000,failOn:'warning'});
  const meta=await image.metadata();
  if(!['jpeg','png','gif','webp'].includes(meta.format)||'image/'+meta.format!==mime)
    fail('The image content must match its file type.');
  if(meta.width*meta.height*(meta.pages||1)>32000000)fail('Choose a smaller image.');
  const pixels=await image.clone().rotate().resize(9,8,{fit:'fill'}).removeAlpha().greyscale().raw().toBuffer();
  let visual='';
  for(let i=0;i<72;i++)if(i%9!==8)visual+=Number(pixels[i]>pixels[i+1]);
  return {visual,digest:crypto.createHash('sha256').update(bytes).digest('hex')};
}
const raw=img=>typeof img==='string'?img:img?.data||img?.url||img?.src;
async function prepare(route,b){
  if(route==='auth/signup'&&!b.roles?.includes?.('seller'))return;
  const files=(route==='auth/signup'||route==='account/upgrade-seller')?b.portfolioImages:route==='profile/me'?b.images||[]:
    route==='profiles'?[...(Array.isArray(b.gallery)?b.gallery:[]),...(b.image&&!String(b.image).startsWith('assets/')?[b.image]:[])]:
    [b.image,...(b.alternateImage?[b.alternateImage]:[])];
  if(!Array.isArray(files)||files.length>(route==='profiles'?13:12))fail('Check the number of images.');
  const disclosure=b.disclosure??'unspecified';
  if(disclosure==='generated')fail('Fully AI-generated images cannot be submitted as original work or product photos.');
  if(!['original','assisted','unspecified'].includes(disclosure))fail('Check your AI disclosure.');
  const cache=new Map();
  b[prepared]={cache,disclosure};
  for(const file of files){
    const input=raw(file);
    if(typeof input!=='string')fail('Choose a valid image.');
    if(cache.has(input)||/^\/media\/[a-f0-9-]+$/.test(input))continue;
    const m=input.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/);
    if(!m)fail('Choose a JPEG, PNG, WebP or GIF image.');
    const bytes=Buffer.from(m[2],'base64');
    if(!bytes.length||bytes.length>10485760)fail('Each image must be 10 MB or smaller.');
    try{
      const checks=await inspect(bytes,m[1]);
      const info=await provenance(bytes,m[1]);
      const output=await sharp(bytes,{animated:true,limitInputPixels:32000000}).rotate()
        .resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).webp({quality:92}).toBuffer();
      cache.set(input,{...checks,...info,output});
    }catch(err){if(err.status)throw err;fail('Unable to decode this image. Choose a valid photo up to 32 megapixels.');}
  }
}
function similar(a,b){
  let n=0;
  for(let i=0;i<64;i++)if(a[i]!==b[i]&&++n>4)return false;
  return true;
}
function save(file,u,b){
  const input=raw(file),{cache,disclosure}=b[prepared],entry=cache.get(input);
  if(!entry){
    const row=db.prepare('SELECT c.* FROM artwork_checks c JOIN media m ON c.media_id=m.id WHERE m.private=0 AND c.owner=? AND c.media_id=?').get(u.email,input?.slice(7));
    const p=get('profiles',u.email);
    const own=[...u.portfolioImages||[],p?.image,...p?.gallery||[]].some(x=>raw(x)===input);
    if(!row&&(!own||!db.prepare('SELECT id FROM media WHERE id=? AND private=0').get(input?.slice(7))))fail('Choose your own approved image.',403);
    return {data:input,disclosure:row?.disclosure||'unspecified',flags:[],evidence:row?.evidence};
  }
  const flags=[];
  if(Array.isArray(file?.flags)){
    for(const f of file.flags.slice(0,12)){
      const s=typeof f==='string'?f:f?.flag;
      if(typeof s==='string'&&s.trim()&&s.length<=80&&!flags.includes(s.trim()))flags.push(s.trim());
    }
  }
  const matches=db.prepare('SELECT c.*,m.private FROM artwork_checks c JOIN media m ON m.id=c.media_id WHERE digest=?').all(entry.digest);
  const reused=matches.find(r=>r.owner===u.email&&!r.private);
  const assisted=disclosure==='assisted'||matches.some(r=>r.owner===u.email&&r.disclosure==='assisted');
  if(reused&&(!assisted||reused.disclosure==='assisted'))return {data:'/media/'+reused.media_id,disclosure:reused.disclosure,evidence:reused.evidence,flags};
  if(matches.some(r=>r.owner!==u.email))flags.push('potential_duplicate');
  else if(db.prepare('SELECT visual FROM artwork_checks WHERE owner<>?').iterate(u.email).some(r=>similar(r.visual,entry.visual)))flags.push('Similar image on another account');
  if(entry.signal)flags.push(entry.signal);
  if(entry.evidence.startsWith('C2PA')&&!/^C2PA (valid|trusted)$/i.test(entry.evidence))flags.push(entry.evidence);
  const id=crypto.randomUUID(),label=assisted?'assisted':disclosure;
  db.prepare('INSERT INTO media VALUES(?,?,2,?)').run(id,'image/webp',entry.output);
  db.prepare('INSERT INTO artwork_checks VALUES(?,?,?,?,?,?)').run(id,u.email,entry.digest,entry.visual,label,entry.evidence);
  return {data:'/media/'+id,disclosure:label,evidence:entry.evidence,flags,fresh:true};
}
function publish(images,email){
  for(const image of images||[]){
    const url=raw(image);
    if(url?.startsWith('/media/'))db.prepare('UPDATE media SET private=0 WHERE private=2 AND id=? AND id IN (SELECT media_id FROM artwork_checks WHERE owner=?)').run(url.slice(7),email);
  }
}
function owns(id,email){return !!email&&!!db.prepare('SELECT 1 FROM artwork_checks WHERE media_id=? AND owner=?').get(id,email);}
async function indexExisting(){
  const refs=new Map();
  function add(owner,img){const src=raw(img);if(src?.startsWith('/media/'))refs.set(src.slice(7),owner);}
  for(const u of all('users'))for(const img of u.portfolioImages||[])add(u.email,img);
  for(const p of all('profiles')){add(p.email,p.image);for(const img of p.gallery||[])add(p.email,img);}
  for(const i of all('listings')){add(i.sellerContact,i.image);add(i.sellerContact,i.alternateImage);}
  for(const [id,owner] of refs){
    const file=db.prepare('SELECT mime,bytes FROM media WHERE id=? AND private=0 AND NOT EXISTS(SELECT 1 FROM artwork_checks WHERE media_id=?)').get(id,id);
    if(!file)continue;
    try{
      const {digest,visual}=await inspect(Buffer.from(file.bytes),file.mime);
      db.prepare("INSERT OR IGNORE INTO artwork_checks VALUES(?,?,?,?,'unspecified','Legacy image')").run(id,owner,digest,visual);
    }catch{console.warn('Skipped indexing a legacy image',id);}
  }
}
module.exports={prepare,save,publish,owns,indexExisting};
