import {damp,galleryPosition,streetPosition} from './damping.js';
// The page owns vertical scrolling. Only the visible, moving part of a scene renders.
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x));
const night=()=>document.documentElement.dataset.cfMode==='dark';

export function inlineTour(kind,title,slides,canMove,expand) {
  if(!slides.length)return;
  const section=document.createElement('section');
  section.className='tour tour-'+kind;
  section.setAttribute('aria-label',title);
  section.innerHTML=`<div class="tour-stage">
      <div class="tour-backup"><img alt="" loading="lazy"></div>
      <canvas aria-hidden="true"></canvas>
      <div class="tour-options">
        <button type="button" data-action="film">Film</button>
        <button type="button" data-action="light"></button>
        <button type="button" data-action="layers" aria-pressed="false">Layers</button>
        <button type="button" data-action="expand" aria-label="Enlarge photos" title="Enlarge photos">⤢</button>
      </div>
      <div class="tour-caption"><small></small><h2></h2><a></a></div>
    </div>
    <div class="tour-controls">
      <button type="button" data-action="prev" aria-label="Previous scene">←</button>
      <button type="button" data-action="play">Play</button>
      <button type="button" data-action="next" aria-label="Next scene">→</button>
      <input type="range" min="0" step="0.01" aria-label="Scene position">
      <output></output>
    </div>`;
  const $=selector=>section.querySelector(selector);
  const {prev,next,play,light,layers,film,expand:zoom}=Object.fromEntries(
    [...section.querySelectorAll('button')].map(b=>[b.dataset.action,b]));
  const stage=$('.tour-stage'), slider=$('input'), image=$('img');
  let canvas=$('canvas');
  const total=slides.length, duration=kind==='story'?4200:5500;
  const captions=$('.tour-caption'), link=$('a');
  const controls=$('.tour-controls');
  const street=kind==='street', product=kind==='product';
  const gallery=kind==='story'||kind==='gallery';
  let climate='normal';
  if(street)section.addEventListener('cf:climate',event=>{
    climate=event.detail;
    if(overview && rail)takeControl();
    renderer?.weather(climate);
    schedule();
  });
  let position=.32, index=-1, yaw=0, pitch=0, split=0, dark=night();
  let active=false, near=false, playing=false, manual=false, drag, raf=0, last=0;
  let rail=false,lift=0,overview=false,liftTarget=0;
  const ascent={speed:0};
  let descent=null;
  const pins=[];
  if(street){
    const layer=document.createElement('div');
    layer.className='city-pins';
    stage.append(layer);
    slides.forEach((slide,i)=>{
      const pin=document.createElement('button');
      pin.type='button';
      pin.textContent=i+1;
      pin.title=slide.title;
      pin.setAttribute('aria-label','Zoom to '+slide.title+' in Paper City');
      pin.onclick=()=>section.dispatchEvent(new CustomEvent('cf:pick-shop',{detail:i}));
      layer.append(pin);
      pins.push(pin);
    });
    section.addEventListener('cf:overview',({detail})=>{
      overview=detail.map;
      liftTarget=overview?1:0;
      if(!detail.guided){
        takeControl();
        if(detail.shop!==undefined){
          position=detail.shop+.32;
          caption();
          if(canMove() && lift>0){
            descent={lift,yaw,pitch,elapsed:0,duration:850+680*lift};
            ascent.speed=0;
            last=performance.now();
          }
        }
        if(!descent)yaw=pitch=0;
        if(!canMove())lift=liftTarget;
        schedule();
      }
    });
  }
  let settleTimer, automatic=false, origin=0, autoplayOffset=0;
  let renderer, loading=false, failed=false, video, target, tween, disposeTimer;
  // Exact critical damping keeps the same response at different refresh rates.
  const velocity={position:0,yaw:0,pitch:0,split:0};
  let coast=false;
  const spring=damp.bind(null,velocity);
  function brake(){
    coast=false;
    velocity.position=velocity.yaw=velocity.pitch=velocity.split=0;
  }
  const opts={passive:true};
  slider.max=total;
  prev.hidden=next.hidden=total===1;
  zoom.hidden=!expand;
  film.hidden=kind!=='story';
  layers.hidden=light.hidden=true;
  $('h2').textContent=slides[0].title;
  function caption(){
    const id=gallery?Math.round(galleryPosition(position,total)):street?Math.round(streetPosition(position,total)):Math.min(total-1,Math.floor(position+.14));
    if(id!==index){
      index=id;
      if(street)section.dispatchEvent(new CustomEvent('cf:shop',{detail:id}));
      const slide=slides[id];
      $('small').textContent=kind==='story'?'By '+slide.artist:street?'Shop by category':slide.artist || title;
      $('h2').textContent=slide.title;
      link.hidden=!slide.href;
      if(slide.href)link.href=slide.href;
      link.textContent=street?(['Makers','Mentors'].includes(slide.title)?'Explore ↗':'Visit shop ↗'):kind==='gallery'||kind==='story'?'View portfolio ↗':'Explore scene ↗';
      image.src=slide.image;
      image.alt=slide.title;
      $('output').textContent=(id+1)+' / '+total;
      slider.setAttribute('aria-valuetext',slide.title+', '+(id+1)+' of '+total);
    }
    slider.value=position;
    slider.style.setProperty('--played',100*position/total+'%');
  }
  function schedule(){
    if(active && !section.inert && !document.hidden && !raf)raf=requestAnimationFrame(tick);
  }
  function stop(){
    descent=null;
    clearTimeout(settleTimer);
    brake();
    automatic=false;
    playing=false;
    play.textContent=position===total?'Replay':'Play';
    tween=null;
    target=null;
  }
  function takeControl(){
    rail=false;
    manual=true;
    stop();
  }
  function destroy(){
    if(!renderer)return;
    renderer.dispose();
    renderer=null;
    section.classList.remove('rendered');
    layers.hidden=light.hidden=true;
    canvasObserver.unobserve(canvas);
    const fresh=document.createElement('canvas');
    fresh.setAttribute('aria-hidden','true');
    canvas.replaceWith(fresh);
    canvas=fresh;
    bindCanvas(canvas);
    canvasObserver.observe(canvas);
  }
  function backup(){
    failed=true;
    destroy();
    section.classList.add('flat');
    image.loading='eager';
    controls.hidden=total===1;
  }
  function setLight(value){
    dark=value;
    light.textContent=dark?'Day':'Night';
    light.setAttribute('aria-label',dark?'Switch to daylight':'Switch to night');
    renderer?.light(value);
    schedule();
  }
  section.addEventListener('cf:prewarm',()=>{prepare(false,true);});
  async function prepare(force=false,bg=false){
    if(failed || loading || renderer || (!force && !canMove()))return;
    loading=true;
    try{
      const {createStudio}=await import('./studio.js');
      if((!bg && !near) || document.hidden || (!force && !canMove()))return;
      renderer=createStudio(canvas,slides,kind,schedule,backup);
      if(street)renderer.weather(climate);
      light.hidden=false;
      layers.hidden=street;
      setLight(dark);
    }catch{backup();}
    finally{loading=false;}
  }
  function tick(now){
    raf=0;
    if(!active || document.hidden || (video && !video.hidden))return;
    const dt=clamp(now-last,0,90);
    last=now;
    if(descent){
      // The lens already smooths altitude. Ease the release of user rotation
      // separately so a tilted map settles level before reaching the door.
      descent.elapsed+=dt;
      const t=canMove()?clamp(descent.elapsed/descent.duration):1;
      const remaining=(1-t)**2*(1+2*t);
      lift=descent.lift*(1-t);
      yaw=descent.yaw*remaining;
      pitch=descent.pitch*remaining;
      if(t===1)descent=null;
    }else if(street && !rail && lift!==liftTarget){
      lift=damp(ascent,'speed',lift,liftTarget,dt/1000,10);
      if(Math.abs(lift-liftTarget)<.0005){lift=liftTarget;ascent.speed=0;}
    }
    if(playing){
      position=Math.min(total,position+dt/duration);
      if(position===total)takeControl();
    }else if(target){
      const seconds=dt/1000;
      position=clamp(spring('position',position,target.position,seconds,product?23:12),0,total);
      yaw=clamp(spring('yaw',yaw,target.yaw,seconds,20),-1,1);
      pitch=clamp(spring('pitch',pitch,target.pitch,seconds,19),-.45,.45);
      split=clamp(spring('split',split,target.split,seconds,16));
      const error=Math.abs(target.position-position)+Math.abs(target.yaw-yaw)+
        Math.abs(target.pitch-pitch)+Math.abs(target.split-split);
      if(error<.001 && Object.values(velocity).every(v=>Math.abs(v)<.025)){
        ({position,yaw,pitch,split}=target);
        target=null;
        brake();
      }
    }else if(coast){
      const decay=Math.exp(-8*dt/1000);
      yaw=clamp(yaw+velocity.yaw*(1-decay)/8,-1,1);
      pitch=clamp(pitch+velocity.pitch*(1-decay)/8,-.45,.45);
      velocity.yaw*=decay;
      velocity.pitch*=decay;
      if(Math.abs(velocity.yaw)+Math.abs(velocity.pitch)<.012)brake();
    }
    if(tween){
      split=spring('split',split,tween.end,dt/1000,13);
      if(Math.abs(split-tween.end)<.002){
        split=tween.end;
        velocity.split=0;
        tween=null;
      }
    }
    caption();
    let settling=false;
    if(renderer){
      try {
        const ready=renderer.draw(position,yaw,pitch,split,canMove()?dt/1000:0,lift,descent);
        if(street){
          canvas.dataset.altitude=lift.toFixed(3);
          for(const [i,pin] of pins.entries()){
            const point=renderer.roofs[i];
            pin.hidden=!overview || !point || point.x<.05 || point.x>.95 || point.y<.11 || point.y>.94;
            if(pin.hidden)continue;
            pin.style.left=(point.x*100)+'%';
            pin.style.top=(point.y*100)+'%';
            pin.setAttribute('aria-pressed',String(i===index));
          }
        }
        settling=renderer.settling();
        if(ready){
          if(!section.classList.contains('rendered')){
            section.classList.add('rendered');
            section.dispatchEvent(new Event('cf:ready'));
          }
        }
      } catch {backup();}
    }
    if(product && renderer){
      const lifted=split>.5;
      if((layers.getAttribute('aria-pressed')==='true')!==lifted){
        layers.setAttribute('aria-pressed',String(lifted));
        layers.textContent=lifted?'Assemble':'Layers';
      }
    }
    if(playing || tween || target || coast || settling || (street && !rail && lift!==liftTarget))schedule();
  }

  // The chapter owns damping while pinned. Applying the tour spring as
  // well would leave the caption and selected map address behind the lens.
  section.addEventListener('cf:rail',({detail})=>{
    if(video && !video.hidden)return;
    const t=detail.progress;
    if(!rail && gallery && !t && !manual)return;
    if(!rail){stop();rail=true;manual=false;}
    position=.32+t*(total-1);
    lift=detail.lift;ascent.speed=0;
    yaw=.18*Math.sin(2*Math.PI*t);
    pitch=.045*Math.sin(Math.PI*t);
    split=0;
    caption();
    schedule();
  });
  section.addEventListener('cf:view-leave',()=>{rail=false;lift=0;ascent.speed=0;});

  // Travel only a short stretch per viewport. A long collection never races past.
  function follow(scrolled=false){
    if(rail || !active || section.inert || manual || !canMove() || document.hidden || document.querySelector('dialog[open]'))return;
    const rect=stage.getBoundingClientRect();
    const progress=clamp((innerHeight-rect.top)/(innerHeight+rect.height));
    const phase=clamp((progress-.12)/.76);
    // Resume tracking from the current artwork after an automatic pass.
    // Never rewind several bays when scrolling resumes.
    const trackOffset=.32+phase**3;
    if(automatic && playing){
      if(!scrolled)return;
      origin=Math.max(0,position-autoplayOffset);
      stop();
    }
    target={
      position:Math.min(total-.05,origin+(product ? .08+.70*phase : trackOffset)),
      yaw:(phase-.5)*(street?.72:product?1.32:.82),
      pitch:(.5-phase)*.32,
      split:product ? Math.pow(Math.sin(Math.PI*phase),2)*.85 : 0
    };
    // Let the opening shot breathe before continuing the film. Never take over
    // a scene that the visitor paused, zoomed, scrubbed or navigated manually.
    clearTimeout(settleTimer);
    if(kind==='story' && progress>.34 && progress<.64) {
      settleTimer=setTimeout(()=>{
        if(!active || manual || document.hidden || !canMove() || section.contains(document.activeElement))return;
        brake();
        target=null;
        autoplayOffset=trackOffset;
        playing=automatic=true;
        play.textContent='Pause';
        last=performance.now();
        schedule();
      },650);
    }
    schedule();
  }
  let scrollFrame=0;
  function onScroll(){
    if(!scrollFrame && !manual)scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;follow(true);});
  }
  function pauseOffscreen(){
    const wasPlaying=automatic;
    stop();
    if(wasPlaying)manual=false;
    video?.pause();
    cancelAnimationFrame(raf);raf=0;
    cancelAnimationFrame(scrollFrame);scrollFrame=0;
  }
  section.addEventListener('cf:view-leave',()=>{
    if(automatic)origin=Math.max(0,position-autoplayOffset);
    pauseOffscreen();
  });
  // Fast reversals can leave the stage intersecting throughout.
  section.addEventListener('cf:view-enter',()=>{
    if(active){follow();schedule();}
  });
  const visible=new IntersectionObserver(([entry])=>{
    active=entry.isIntersecting;
    if(active){
      window.addEventListener('scroll',onScroll,opts);
      follow();schedule();
    }else{
      window.removeEventListener('scroll',onScroll);
      pauseOffscreen();
    }
  });
  visible.observe(stage);
  new IntersectionObserver(([entry])=>{
    near=entry.isIntersecting;
    clearTimeout(disposeTimer);
    if(near)prepare();
    else disposeTimer=setTimeout(destroy,12000);
  },{rootMargin:'520px 0px'}).observe(stage);
  new ResizeObserver(()=>{follow();schedule();}).observe(stage);
  // The caption can move outside the canvas while the stage retains its height.
  const canvasObserver=new ResizeObserver(schedule);
  canvasObserver.observe(canvas);
  new MutationObserver(()=>setLight(night())).observe(document.documentElement,{attributes:true,attributeFilter:['data-cf-mode']});
  reduce.addEventListener('change',()=>{
    pauseOffscreen();
    if(canMove() && near)prepare();
    follow();schedule();
  });
  document.addEventListener('cf:panel-open',pauseOffscreen);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)pauseOffscreen();
    else if(near){prepare();follow();schedule();}
  });
  window.addEventListener('pagehide',()=>{pauseOffscreen();destroy();});
  window.addEventListener('pageshow',e=>{if(e.persisted && near){prepare();follow();schedule();}});

  // Explicit navigation stays put while the visitor inspects a work.
  function step(dir){
    takeControl();
    position=(index+dir+total)%total+.32;
    yaw=pitch=0;
    play.textContent='Play';
    caption();schedule();
  }
  prev.onclick=()=>step(-1);
  next.onclick=()=>step(1);
  zoom.onclick=()=>{takeControl();expand(index);};
  play.onclick=()=>{
    if(playing)return takeControl();
    takeControl();
    prepare(true);
    if(position>=total)position=0;
    playing=true;
    play.textContent='Pause';
    last=performance.now();
    schedule();
  };
  slider.oninput=()=>{position=Number(slider.value);takeControl();caption();schedule();};
  light.onclick=()=>setLight(!dark);
  layers.onclick=()=>{
    takeControl();
    const end=split>.5?0:1;
    layers.setAttribute('aria-pressed',String(!!end));
    layers.textContent=end?'Assemble':'Layers';
    if(canMove()){last=performance.now();tween={end};}
    else split=end;
    schedule();
  };
  film.onclick=()=>{
    takeControl();
    if(!video){
      video=document.createElement('video');
      video.controls=true;video.playsInline=true;video.hidden=true;
      video.src='/assets/films/maker-reel.mp4';
      video.setAttribute('aria-label','Maker spotlight, a silent portfolio reel by Gauri Gandre, Aditi, Sanika, Pratiksha and Samyak Misal');
      stage.append(video);
    }
    const showing=video.hidden;
    video.hidden=!showing;
    film.textContent=showing?'Back':'Film';
    captions.hidden=controls.hidden=showing;
    section.classList.toggle('screening',showing);
    if(showing)video.play().catch(()=>{});
    else {video.pause();schedule();}
  };
  section.addEventListener('focusin',()=>{if(automatic && section.matches(':focus-within') && document.activeElement.matches(':focus-visible'))takeControl();});
  section.onkeydown=e=>{
    if(e.target===slider || e.target===video || e.target.closest('.paper-city'))return;
    if(e.key==='Home' || e.key==='Escape'){
      if(video && !video.hidden)film.click();
      takeControl();manual=false;split=yaw=pitch=0;
      layers.textContent='Layers';layers.setAttribute('aria-pressed','false');
      follow();schedule();return;
    }
    if(e.shiftKey && ['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();
      takeControl();
      yaw=clamp(yaw+(e.key==='ArrowRight'?.13:e.key==='ArrowLeft'?-.13:0),-1,1);
      pitch=clamp(pitch+(e.key==='ArrowDown'?.08:e.key==='ArrowUp'?-.08:0),-.45,.45);
      schedule();
    }else if(total>1 && ['ArrowLeft','ArrowRight'].includes(e.key))step(e.key==='ArrowRight'?1:-1);
  };
  function bindCanvas(c){
    c.onpointerdown=e=>{
      if(e.button!==0)return;
      brake();
      drag={x:e.clientX,y:e.clientY,yaw,pitch,time:e.timeStamp,vx:0,vy:0,id:e.pointerId};
      c.setPointerCapture(e.pointerId);
    };
    c.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
      if(!drag.started && (Math.abs(dx)<5 || (e.pointerType==='touch' && Math.abs(dx)<Math.abs(dy))))return;
      if(!drag.started){
        takeControl();
        drag.started=true;
        section.dispatchEvent(new Event('cf:drag',{bubbles:true}));
      }
      const oldYaw=yaw, oldPitch=pitch;
      yaw=clamp(drag.yaw+dx/stage.clientWidth*1.7,-1,1);
      pitch=clamp(drag.pitch+dy/stage.clientHeight,-.45,.45);
      const seconds=Math.max(.004,(e.timeStamp-drag.time)/1000);
      const mix=1-Math.exp(-seconds*30);
      drag.vx+=((yaw-oldYaw)/seconds-drag.vx)*mix;
      drag.vy+=((pitch-oldPitch)/seconds-drag.vy)*mix;
      drag.time=e.timeStamp;
      schedule();
    };
    c.onpointerup=e=>{
      if(overview && renderer && drag?.id===e.pointerId && !drag.started){
        const r=c.getBoundingClientRect();
        const shop=renderer.pick(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
        if(shop>=0)section.dispatchEvent(new CustomEvent('cf:pick-shop',{detail:shop}));
      }
      if(!drag?.started || drag.id!==e.pointerId || !canMove())return;
      const damp=Math.exp(-Math.max(0,e.timeStamp-drag.time)/40);
      velocity.yaw=clamp(drag.vx*damp,-2,2);
      velocity.pitch=clamp(drag.vy*damp,-.85,.85);
      coast=true;
      last=performance.now();
      schedule();
    };
    c.onlostpointercapture=()=>{drag=null;};
    c.ondblclick=()=>{brake();yaw=pitch=0;schedule();};
  }
  bindCanvas(canvas);
  section.addEventListener('cf:focus-work',e=>{
    stop();
    manual=false;
    origin=e.detail;
    position=origin+.32;
    caption();follow();schedule();
  });
  section.addEventListener('cf:travel',e=>{
    takeControl();
    const dest=clamp(e.detail,0,total-1)+.32;
    if(!overview && !section.hidden && !section.inert && active && canMove() && renderer && Math.abs(dest-position)<2.5)target={position:dest,yaw:0,pitch:0,split:0};
    else {position=dest;caption();}
    schedule();
  });
  caption();
  return section;
}
