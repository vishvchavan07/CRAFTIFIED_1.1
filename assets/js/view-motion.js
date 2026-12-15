import {damp} from './damping.js';

// Sample the same critically damped system as the tour cameras. The browser
// interpolates the samples on its animation clock, independent of WebGL FPS.
const duration=340;
const velocity={x:0};
let x=0;
const path=Array.from({length:31},(_,i)=>{
  if(i)x=damp(velocity,'x',x,1,duration/30000,16);
  return x;
});
const spring=path.map(value=>value/path.at(-1));

// Cinematic moves start and land with zero acceleration. Keep the faster
// spring response for direct tab presses.
const dolly=path.map((_,i)=>{
  const t=i/(path.length-1);
  return t*t*t*(10+t*(6*t-15));
});

export function viewMotion(city,views,canMove){
  const order=Object.keys(views);
  let current,finish;
  const settle=()=>finish?.();
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',settle);
  window.addEventListener('pagehide',settle);
  window.addEventListener('resize',settle);
  document.addEventListener('visibilitychange',settle);
  // A new interaction with a scene should never chase a moving target.
  city.addEventListener('pointerdown',e=>{
    if(!e.target.closest('.scene-switch'))settle();
  },true);
  city.addEventListener('focusin',e=>{
    if(!e.target.closest('.scene-switch'))settle();
  });

  return function change(name,layout,guided=false){
    if(current===name){layout();return;}
    const previous=views[current],next=views[name];
    const direction=Math.sign(order.indexOf(name)-order.indexOf(current));
    const animate=previous && city.animate && canMove() && !document.hidden;
    const startHeight=city.offsetHeight;
    settle();
    const oldTop=previous?.offsetTop;
    current=name;
    if(previous){
      previous.inert=true;
      previous.dispatchEvent(new Event('cf:view-leave'));
    }
    for(const panel of Object.values(views)){
      panel.hidden=panel!==next && (!animate||panel!==previous);
    }
    next.inert=false;
    if(animate){
      previous.classList.add('scene-departing');
      previous.style.top=oldTop+'px';
    }
    layout();
    next.dispatchEvent(new Event("cf:view-enter"));
    if(!animate)return;

    const height=city.offsetHeight;
    const delta=oldTop-next.offsetTop;
    const travel=direction*Math.min(68,city.clientWidth*.09);
    const origin=next.clientWidth/2;
    const curve=guided ? dolly : spring;
    const animations=[];
    const play=(el,frames,ms=duration)=>{
      const animation=el.animate(frames,{duration:ms,fill:'both'});
      animations.push(animation);
      return animation;
    };
    city.classList.add('scene-changing');
    // Only the gallery and the street need a panel transition.
    let arrival;
    next.style.transformOrigin=origin+'px 48%';
    previous.style.willChange='transform,opacity';
    next.style.willChange='transform,opacity';
    if(guided){
      // Track sideways through the doorway. Both walls share the same
      // moving edge, including when the visitor backs out of the gallery.
      const width=city.clientWidth;
      play(previous,curve.map(t=>({
        transform:'translate3d('+(-direction*width*t)+'px,'+(-delta*t)+'px,0)'
      })));
      arrival=play(next,curve.map(t=>({
        transform:'translate3d('+(direction*width*(1-t))+'px,'+(delta*(1-t))+'px,0)'
      })));
    }else{
      play(previous,curve.map(t=>({
        opacity:Math.min(1,(1-t)*4),
        transform:'translate3d('+(-travel*.55*t)+'px,'+(-delta*t)+'px,0) scale('+(1-.035*t)+')'
      })));
      arrival=play(next,curve.map(t=>({
        opacity:Math.min(1,0.2+t*1.2),
        transform:'translate3d('+(travel*(1-t))+'px,'+(delta*(1-t))+'px,0) scale('+(1+.035*(1-t))+')'
      })));
    }
    const caption=next.querySelector('.tour-caption,.map-route');
    if(caption)play(caption,curve.map(t=>({transform:'translateY('+(12*(1-t))+'px)',opacity:t*t})));
    const controls=city.querySelector('.district-controls:not([hidden])');
    if(controls)play(controls,[{opacity:0,transform:'translateY(-5px)'},{opacity:1,transform:'none'}],190);
    finish=()=>{
      arrival.onfinish=null;
      previous.hidden=true;
      previous.classList.remove('scene-departing');
      previous.style.removeProperty('top');
      previous.style.removeProperty('will-change');
      previous.style.removeProperty('transform-origin');
      next.style.removeProperty('will-change');
      next.style.removeProperty('transform-origin');
      city.classList.remove('scene-changing');
      for(const a of animations)a.cancel();
      finish=null;
    };
    arrival.onfinish=finish;
  };
}
