import {damp} from './damping.js';
// Motion enhancements never intercept scrolling or replace native controls.
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const fine=matchMedia('(hover:hover) and (pointer:fine)');
const moving=()=>!reduced.matches && !navigator.connection?.saveData;
const hero=document.querySelector('.cf-cover');
if(hero){
  let pending=false;
  function drift(){
    pending=false;
    const box=hero.getBoundingClientRect();
    const progress=moving()?Math.min(1,Math.max(0,-box.top/box.height)):0;
    hero.style.setProperty('--sun-offset',progress*34+'%');
    hero.style.setProperty('--paper-depth',progress*9+'px');
  }
  function scroll(){
    if(!pending){pending=true;requestAnimationFrame(drift);}
  }
  new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){drift();window.addEventListener('scroll',scroll,{passive:true});}
    else window.removeEventListener('scroll',scroll);
  }).observe(hero);
  reduced.addEventListener('change',drift);
}

// Inspect original pixels using object-fit:contain geometry, excluding letterboxing.
for(const photo of document.querySelectorAll('.cf-detail figure img')){
  const lens=document.createElement('div');
  lens.className='atelier-lens';
  lens.hidden=true;
  lens.setAttribute('aria-hidden','true');
  const glass=document.createElement('img');
  glass.alt='';
  lens.append(glass);
  document.body.append(lens);
  const hide=()=>lens.hidden=true;
  photo.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||!fine.matches||!moving()||!photo.naturalWidth)return hide();
    const box=photo.getBoundingClientRect();
    const scale=Math.min(box.width/photo.naturalWidth,box.height/photo.naturalHeight);
    const w=photo.naturalWidth*scale,h=photo.naturalHeight*scale;
    const x=e.clientX-box.left-(box.width-w)/2,y=e.clientY-box.top-(box.height-h)/2;
    if(x<0||y<0||x>w||y>h)return hide();
    if(glass.src!==photo.currentSrc)glass.src=photo.currentSrc;
    const radius=Math.min(90,w*.23,h*.23);
    lens.hidden=false;
    Object.assign(lens.style,{left:e.clientX-radius+'px',top:e.clientY-radius+'px',width:radius*2+'px',height:radius*2+'px'});
    Object.assign(glass.style,{width:w*2.4+'px',height:h*2.4+'px',left:radius-x*2.4+'px',top:radius-y*2.4+'px'});
  },{passive:true});
  for(const event of ['pointerleave','pointerdown','pointercancel'])photo.addEventListener(event,hide);
  window.addEventListener('scroll',hide,{passive:true});
  window.addEventListener('blur',hide);
  reduced.addEventListener('change',hide);
}

// A small change of angle shifts perspective smoothly as the pointer crosses a print.
let tilted,frame=0,lastTilt=0,tiltScrollY=0;
const speed={x:0,y:0};
let x=0,y=0,goalX=0,goalY=0;
function resetTilt(){
  cancelAnimationFrame(frame);frame=0;
  if(!tilted)return;
  for(const key of ['--lift-x','--lift-y','--shine-x','--shine-y'])tilted.style.removeProperty(key);
  tilted.removeAttribute('data-tilting');
  tilted=null;
  tiltScrollY=0;
  speed.x=speed.y=x=y=goalX=goalY=0;
}
function tilt(now){
  frame=0;
  if(!tilted?.isConnected||!moving())return resetTilt();
  const dt=Math.min(.05,(now-lastTilt)/1000);
  lastTilt=now;
  x=damp(speed,'x',x,goalX,dt,24);
  y=damp(speed,'y',y,goalY,dt,24);
  tilted.style.setProperty('--lift-x',(-y*4.5).toFixed(3)+'deg');
  tilted.style.setProperty('--lift-y',(x*5.5).toFixed(3)+'deg');
  tilted.style.setProperty('--shine-x',(50-x*72).toFixed(2)+'%');
  tilted.style.setProperty('--shine-y',(50-y*72).toFixed(2)+'%');
  if(Math.hypot(x-goalX,y-goalY)>.001 || Math.hypot(speed.x,speed.y)>.015)
    frame=requestAnimationFrame(tilt);
  else if(goalX===0&&goalY===0)resetTilt();
}
document.addEventListener('pointermove',e=>{
  if(!fine.matches||!moving()||e.pointerType!=='mouse')return;
  const item=e.target.closest('.cf-card,.cf-discover a,.cf-category,.mk-plate .mk-gallery');
  if(tilted!==item){
    if(tilted)resetTilt();
    tilted=item;
    tiltScrollY=window.scrollY;
  }
  if(!item)return;
  const b=item.getBoundingClientRect();
  if(!b.width||!b.height)return;
  goalX=Math.max(-.5,Math.min(.5,(e.clientX-b.left)/b.width-.5));
  goalY=Math.max(-.5,Math.min(.5,(e.clientY-b.top)/b.height-.5));
  item.setAttribute('data-tilting','');
  if(!frame){lastTilt=performance.now();frame=requestAnimationFrame(tilt);}
},{passive:true});
document.addEventListener('pointerout',e=>{
  if(!tilted)return;
  if(!e.relatedTarget || !tilted.contains(e.relatedTarget)){
    goalX=0;goalY=0;
    if(!frame){lastTilt=performance.now();frame=requestAnimationFrame(tilt);}
  }
});
window.addEventListener('scroll',()=>{
  if(tilted && Math.abs(window.scrollY-tiltScrollY)>60)resetTilt();
},{passive:true});
document.addEventListener('pointercancel',resetTilt);
document.documentElement.addEventListener('pointerleave',resetTilt);
reduced.addEventListener('change',resetTilt);
window.addEventListener('blur',resetTilt);

document.addEventListener('input',event=>{
  if(!event.target.matches('#makerBudget[type=range],.cp-range')||!moving())return;
  const value=event.target.closest('form')?.querySelector('input[type=number]');
  if(!value)return;
  value.getAnimations().filter(a=>a.id==='budget').forEach(a=>a.cancel());
  value.animate({scale:[1,1.04,1]},{id:'budget',duration:200});
});

// A short-lived tilt hints at the stack without rotating labels or controls.
document.addEventListener('toggle',e=>{
  if(!moving()||!e.target.matches('.cf-project[open],.mk-reviews[open],.mk-brief[open],.cf-activity[open]'))return;
  for(const child of e.target.children){
    if(child.tagName!=='SUMMARY')child.animate({opacity:[0,1],translate:['0 -6px','0 0']},{duration:235,easing:'ease-out'});
  }
},true);

if(hero){
  const hour=new Date().getHours();
  hero.dataset.daylight=hour<7||hour>=19?'dusk':hour<12?'dawn':hour>=16?'gold':'noon';
  if(moving()){
    const dust=document.createElement('div');
    dust.className='sun-motes';dust.setAttribute('aria-hidden','true');
    for(let i=0;i<14;i++){
      const mote=document.createElement('i');
      mote.style.cssText='left:'+(50+(i*13)%50)+'%;top:'+(i*31%90)+'%;animation-delay:'+i*.12+'s';
      dust.append(mote);
    }
    hero.append(dust);
  }
}

// Report only browser connectivity. No claims about the server or unsaved edits.
const connection=document.createElement('div');
connection.setAttribute('role','status');
connection.className='connection-note';
document.body.append(connection);
let dismiss;
function signal(){
  clearTimeout(dismiss);
  connection.textContent=navigator.onLine?'Back online':'Offline · Reconnect before sending or saving';
  if(navigator.onLine)dismiss=setTimeout(()=>{connection.textContent='';},2800);
}
if(!navigator.onLine)signal();
window.addEventListener('offline',signal);
window.addEventListener('online',signal);

const unavailable=document.querySelector('#listingDetail>h1');
if(unavailable){
  const next=document.createElement('a');
  next.href='marketplace.html';next.className='cf-primary';next.textContent='Browse available items';
  unavailable.parentElement.classList.add('unavailable-listing');
  unavailable.parentElement.append(next);
}
const cardImages='.cf-card a>img,.mk-card .mk-art,.cf-detail figure img';
function readyImage(img){
  img.classList.remove('waiting-image');
  if(!img.naturalWidth)img.classList.add('missing-image');
  else img.classList.remove('missing-image');
}
function markImage(img){
  if(img.complete)readyImage(img);
  else img.classList.add('waiting-image');
}
for(const name of ['load','error'])document.addEventListener(name,event=>{
  if(event.target.matches?.(cardImages))readyImage(event.target);
},true);
document.querySelectorAll(cardImages).forEach(markImage);
const market=document.querySelector('#marketplaceCards');
if(market)new MutationObserver(()=>market.querySelectorAll(cardImages).forEach(markImage)).observe(market,{childList:true});
