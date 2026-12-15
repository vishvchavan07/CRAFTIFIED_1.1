import {damp} from './damping.js';
// Keep the scroll ruler independent of the changing panel heights. Native page
// scrolling handles touch inertia, keyboard paging and quick passes through it.
export function sceneScroll(city, selectView, canMove){
  const track=document.createElement('div');
  track.className='scene-track';
  city.before(track);
  track.append(city);
  const story=city.querySelector('.tour-story');
  const street=city.querySelector('.tour-street');
  const velocity={travel:0};
  let travel,last;
  const clamp=x=>Math.min(1,Math.max(0,x));
  function drive(panel,progress,lift=0){
    panel.dispatchEvent(new CustomEvent('cf:rail',{detail:{progress:clamp(progress),lift}}));
  }
  let step=0,manual=false,frame=0;
  const road=city.querySelector('.district-road');
  function hold(){
    manual=true;
    travel=undefined;
  }
  city.addEventListener('click',e=>{
    if(e.target.closest('button,select,input,a,video,canvas'))hold();
  },true);
  city.addEventListener('input',hold);
  street.addEventListener('cf:pick-shop',hold,true);
  city.addEventListener('cf:drag',hold);
  road.addEventListener('wheel',e=>{
    if(Math.abs(e.deltaX)>Math.abs(e.deltaY) || e.shiftKey)hold();
  },{passive:true});
  road.addEventListener('gotpointercapture',e=>{
    if(e.pointerType==='mouse')hold();
  });
  let start;
  road.addEventListener('touchstart',()=>{start=road.scrollLeft;},{passive:true});
  road.addEventListener('scroll',()=>{
    if(start!=null && Math.abs(road.scrollLeft-start)>6)hold();
  },{passive:true});
  road.addEventListener('touchend',()=>{start=null;},{passive:true});
  road.addEventListener('touchcancel',()=>{start=null;},{passive:true});

  function update(now){
    frame=0;
    const enabled=canMove();
    track.classList.toggle('guided',enabled);
    const rect=track.getBoundingClientRect();
    if(!enabled || document.hidden || rect.top>=innerHeight || rect.bottom<=0){
      manual=false;
      travel=undefined;
      return;
    }
    if(manual || city.querySelector(':focus-visible:not([data-view])') || document.querySelector('dialog[open]'))return;
    // One spring drives both camera rails. Stop sampling once the lens rests.
    const goal=clamp(-rect.top/rect.height);
    if(travel===undefined){
      travel=goal;
      velocity.travel=0;
    }else{
      // Idle time before a fresh gesture is not time spent in motion.
      const elapsed=(now-last)/1000;
      const dt=elapsed>.12 ? 1/60 : Math.min(.06,elapsed);
      travel=damp(velocity,'travel',travel,goal,dt,17);
    }
    last=now;
    if(Math.abs(goal-travel)>.00005 || Math.abs(velocity.travel)>.001)schedule();
    else {travel=goal;velocity.travel=0;}

    // Hold each end frame briefly, so the focal point survives a reversal.
    const next=travel>(step===2 ? .495 : .51) ? 2 :
      travel<(step===0 ? .195 : .18) ? 0 : 1;
    if(next!==step || travel===goal){
      selectView(['story','street','map'][next],true);
      step=next;
    }
    if(step===0)drive(story,travel/.175);
    else drive(street,(travel-.20)/.255,clamp((travel-.455)/.215));
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(update);
  }
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  window.addEventListener('pageshow',schedule);
  document.addEventListener('visibilitychange',schedule);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',schedule);
  navigator.connection?.addEventListener('change',schedule);
  update(performance.now());
}
