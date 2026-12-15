import './atelier.js';
import {inlineTour} from './tour.js';
// All artwork here is decorative. Links, search and photographs stay in the document.
const hero = document.querySelector('.cf-cover');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const moving = () => !reduced.matches && !navigator.connection?.saveData;
const root = document.documentElement;

function flyBird() {
  const mark = [...document.querySelectorAll('[data-cf-pet] .cf-mark')].find(el => el.getBoundingClientRect().width);
  if (!mark || !moving() || !hero || hero.getBoundingClientRect().bottom < 0) return;
  const from = mark.getBoundingClientRect(), to = hero.getBoundingClientRect();
  const bird = mark.cloneNode(true);
  bird.setAttribute('class','paper-flight');
  bird.style.left = from.x + 'px';
  bird.style.top = from.y + 'px';
  document.body.append(bird);
  const dx = to.left + to.width * .69 - from.x, dy = to.top + to.height * .28 - from.y;
  const flight = bird.animate([
    {opacity:0,transform:'scale(.65)'},
    {opacity:1,transform:`translate(${dx*.29}px,${dy*.85}px) rotate(18deg)`},
    {opacity:1,transform:`translate(${dx*.7}px,${dy*.54}px) rotate(-14deg) scale(1.25)`},
    {opacity:0,transform:`translate(${dx}px,${dy}px) scale(.18)`}
  ].reverse(),{duration:1450,easing:'ease-in-out'});
  const cancel=()=>flight.cancel();
  window.addEventListener('scroll',cancel,{once:true,passive:true});
  flight.finished.catch(()=>{}).finally(()=>{
    bird.remove();
    window.removeEventListener('scroll',cancel);
  });
}

const login = document.querySelector('.login-title');
if(login && moving()){
  const bird=document.querySelector('[data-cf-pet] .cf-mark')?.cloneNode(true);
  if(bird){
    bird.setAttribute('class','login-bird');
    login.prepend(bird);
  }
}
if (hero) {
  const sky = document.createElement('div');
  sky.className='paper-sky';
  sky.setAttribute('aria-hidden','true');
  sky.innerHTML='<i></i>'+Array.from({length:19},(_,i)=>
    `<b style="left:${46+(i*13)%53}%;top:${5+(i*29)%86}%;animation-delay:${i*.09}s;font-size:${8+i%4*3}px">✦</b>`).join('');
  hero.append(sky);
  flyBird();
  const painting = hero.querySelector('picture');
  // Clip the actual print with an uneven brush edge. The copy stays available throughout.
  if (moving()) {
    const strokes = [-32,25,46,78,105].map(x=>{
      const edge = [2,10,3,21,6,16,2,12,1,22,7,12,3,14,0,11,4].map((n,i)=>`${x+n}% ${i*6.25}%`);
      return {clipPath:'polygon(0 0,'+edge.join(',')+',0 100%)'};
    });
    painting.animate(strokes,{duration:1000,easing:'cubic-bezier(.21,.63,.32,1)'});
  }
  const themeObserver = new MutationObserver(()=>{
    if (moving()) sky.animate([{opacity:0,translate:'0 15px'},{opacity:1,translate:'0 0'}],{duration:680});
  });
  themeObserver.observe(root,{attributes:true,attributeFilter:['data-cf-mode']});
}

// A glancing light follows the pointer within the active frame only.
let frame, tick;
document.addEventListener('pointermove', event=>{
  if (event.pointerType!=='mouse' || !moving()) return;
  const target=event.target.closest('.cf-card,.mk-gallery,.cf-room,.cf-studio-grid figure,.paper-city,.cf-maker');
  if (frame!==target) {
    frame?.classList.remove('under-light');
    frame=target;
    frame?.classList.add('under-light');
  }
  if (!frame || tick) return;
  tick=requestAnimationFrame(()=>{
    tick=0;
    if (!frame) return;
    const r=frame.getBoundingClientRect();
    frame.style.setProperty('--beam-x',(event.clientX-r.left)+'px');
    frame.style.setProperty('--beam-y',(event.clientY-r.top)+'px');
  });
},{passive:true});

document.addEventListener('click', event=>{
  const button=event.target.closest('.cf-heart,.mk-save');
  if (!button || !moving() || button.getAttribute('aria-pressed')!=='true') return;
  const r=button.getBoundingClientRect();
  if (!r.width) return;
  const ripple=document.createElement('span');
  ripple.className='paper-heart';
  ripple.setAttribute('aria-hidden','true');
  ripple.textContent='♥';
  ripple.style.left=r.left+r.width/2+'px';
  ripple.style.top=r.top+r.height/2+'px';
  (button.closest('dialog[open]') || document.body).append(ripple);
  ripple.onanimationend=ripple.onanimationcancel=()=>ripple.remove();
});

document.addEventListener('input',e=>{
  const control=e.target;
  if(!control.matches('input[type=range]'))return;
  const ratio=(control.valueAsNumber-Number(control.min||0))/(Number(control.max||100)-Number(control.min||0));
  control.style.setProperty('--level',Math.round(ratio*100)+'%');
  control.classList.add('ink-range');
});

document.addEventListener('change',e=>{
  if(!moving() || !e.target.matches('input[type=file]') || !e.target.files.length)return;
  const field=e.target.closest('.form-group,.profile-section-card,.wizard-panel');
  field?.animate([{filter:'sepia(.65)',opacity:.72},{filter:'none',opacity:1}],{duration:520});
});

const requests=document.querySelector('#requests');
if(requests && location.hash==='#requests'){
  let time;
  try {
    time=Number(sessionStorage.getItem('cf-request-receipt'));
    sessionStorage.removeItem('cf-request-receipt');
  } catch {}
  if(time && Date.now()-time<10000 && KKState.kk_bookings.length) {
    const receipt=document.createElement('p');
    receipt.className='cf-receipt';
    receipt.setAttribute('role','status');
    receipt.innerHTML='<i aria-hidden="true"></i>Request sent';
    requests.prepend(receipt);
  }
}
if (document.querySelector('#adminShell,#requests')) {
  const {activity}=await import('./activity.js');
  activity(window.KKState);
}

// Show the unmodified source at a larger size and let the user pan to inspect it.
const figure=document.querySelector('.cf-detail figure');
if (figure) {
  const sources=[...figure.querySelectorAll('img')];
  const inspect=document.createElement('button');
  inspect.className='cf-inspect';
  inspect.textContent=sources.length>1?'View photos':'View photo';
  const viewer=document.createElement('dialog');
  viewer.className='cf-viewer';
  viewer.setAttribute('aria-label','Listing photographs');
  viewer.innerHTML='<header><span></span><button type="button">Close ×</button></header><div tabindex="0"><img alt=""></div><footer><button>Previous</button><button>Zoom in</button><button>Next</button></footer>';
  const [close,prev,zoom,next]=viewer.querySelectorAll('button');
  const pane=viewer.querySelector('div'), image=viewer.querySelector('img');
  let index=0;
  function draw(i) {
    index=(i+sources.length)%sources.length;
    pane.classList.remove('magnified');
    zoom.textContent='Zoom in';
    image.src=sources[index].src;
    image.alt=sources[index].alt;
    viewer.querySelector('header span').textContent='Photo '+(index+1)+' / '+sources.length;
    if(moving()) image.animate({opacity:[.45,1]},{duration:220});
  }
  prev.hidden=next.hidden=sources.length===1;
  prev.onclick=()=>draw(index-1);
  next.onclick=()=>draw(index+1);
  close.onclick=()=>viewer.close();
  image.ondblclick=e=>{
    const rect=image.getBoundingClientRect();
    const x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
    zoom.click();
    if(pane.classList.contains('magnified')){
      pane.scrollLeft=x*pane.scrollWidth-pane.clientWidth/2;
      pane.scrollTop=y*pane.scrollHeight-pane.clientHeight/2;
    }
  };
  zoom.onclick=()=>{
    const big=pane.classList.toggle('magnified');
    zoom.textContent=big?'Fit photo':'Zoom in';
    pane.scrollLeft=(pane.scrollWidth-pane.clientWidth)/2;
    pane.scrollTop=(pane.scrollHeight-pane.clientHeight)/2;
  };
  viewer.onkeydown=e=>{
    if(pane.classList.contains('magnified') || sources.length<2)return;
    if(e.key==='ArrowLeft')prev.click();
    if(e.key==='ArrowRight')next.click();
  };
  let touch;
  pane.ontouchstart=e=>{touch=e.touches.length===1 && e.touches[0]};
  pane.ontouchend=e=>{
    if(!touch || pane.classList.contains('magnified'))return;
    const dx=e.changedTouches[0].clientX-touch.clientX;
    if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-touch.clientY))draw(index+(dx<0?1:-1));
  };
  function open(i) {
    draw(i);
    viewer.showModal();
    viewer.dispatchEvent(new Event('cf:panel-open',{bubbles:true}));
  }
  inspect.onclick=()=>open(0);
  sources.forEach((photo,i)=>photo.addEventListener('click',()=>open(i)));
  document.body.append(viewer);
  const photos=sources.map(photo=>({image:photo.src,title:photo.alt,artist:'Original photo'}));
  figure.append(inspect);
  figure.closest('.cf-detail').after(inlineTour('product','Photo studio',photos,moving,open));
}

const listed=document.querySelector('#successToast');
if(listed) {
  const flight=import('./paper-flight.js').catch(()=>null);
  const confirmed=new MutationObserver(async ()=>{
    if(!listed.classList.contains('show') || !moving())return;
    confirmed.disconnect();
    listed.dispatchEvent(new Event('cf:parcel',{bubbles:true}));
    const physics=await flight;
    if(!physics||!moving()||!listed.classList.contains('show'))return;
    for(let i=0;i<(innerWidth<600?12:20);i++) {
      const piece=document.createElement('i');
      piece.className='paper-piece';
      document.body.append(piece);
      const {frames,duration}=physics.paperFlight(innerWidth,innerHeight);
      const animation=piece.animate(frames,{duration,fill:'both'});
      animation.oncancel=animation.onfinish=()=>piece.remove();
    }
  });
  confirmed.observe(listed,{attributes:true,attributeFilter:['class']});
}
