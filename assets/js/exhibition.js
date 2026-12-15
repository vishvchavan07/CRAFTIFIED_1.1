import {inlineTour} from './tour.js';
export async function exhibition(hero,sketch,canMove) {
  const catalogue=window.campusCircleData;
  if (!catalogue) return;
  const makers=[...catalogue.featuredProfiles,...catalogue.extraProfiles];
  const craft={gauri:'art',aditi:'yarn',sanika:'fest',pratiksha:'other',samyak:'film',vishv:'photo'};
  const works=makers.flatMap(m=>m.gallery.map((w,i)=>({
    maker:m.id,role:m.title,portrait:m.image,image:w.src,title:w.title,artist:m.name,icon:craft[m.id],href:'profiles.html?maker='+encodeURIComponent(m.id)+'&work='+(i+1)
  })));
  // Select one portfolio photograph per maker. The URL retains its catalogue index.
  const picks=['gauri_work2.jpeg','aditi_work2.jpeg','sanika_work1.jpeg','pratiksha_work3.jpeg','samyak_work3.jpeg','vishv_photo1.jpg'];
  const reel=picks.map(file=>works.find(w=>w.image.endsWith('/'+file))).filter(Boolean);
  const slides=hero?reel:works;
  if(!slides.length)return;
  const dialog=document.createElement('dialog');
  dialog.className='cf-exhibit';
  if (hero) dialog.classList.add('cf-reel');
  dialog.setAttribute('aria-label',hero?'Maker spotlight':'Artwork exhibition');
  dialog.innerHTML='<header><span></span><button autofocus>Close ×</button></header><div class="cf-room"></div><div class="cf-credit" aria-live="polite"><small></small><h2></h2><a></a></div><footer><button>← Previous</button><button>Play</button><button>Next →</button></footer>';
  document.body.append(dialog);
  const [close,prev,play,next]=dialog.querySelectorAll('button');
  const room=dialog.querySelector('.cf-room');
  const zoom=document.createElement('button');
  zoom.textContent='Zoom';
  zoom.setAttribute('aria-pressed','false');
  close.before(zoom);
  function magnify(value) {
    room.classList.toggle('magnify',value);
    zoom.setAttribute('aria-pressed',String(value));
    zoom.textContent=value?'Fit':'Zoom';
    room.scrollTo(0,0);
  }
  zoom.onclick=()=>{ stop(); magnify(!room.classList.contains('magnify')); };
  room.onclick=e=>{
    if (e.target.matches('.centre img')) zoom.click();
  };
  let index=0,timer;
  const credit=dialog.querySelector('.cf-credit');
  const choices=[];
  if(hero){
    const byline=document.createElement('div');
    byline.className='spotlight-byline';
    byline.innerHTML='<img alt=""><div><strong></strong><span></span></div>';
    credit.querySelector('a').before(byline);
    const strip=document.createElement('div');
    strip.className='spotlight-strip';
    strip.setAttribute('role','group');
    strip.setAttribute('aria-label','Choose artwork');
    slides.forEach((work,i)=>{
      const choice=document.createElement('button');
      choice.setAttribute('aria-label',work.title+' by '+work.artist);
      const thumb=new Image();
      thumb.src=work.image;
      thumb.alt='';
      thumb.loading='lazy';
      choice.append(thumb);
      choice.onclick=()=>advance(i-index);
      strip.append(choice);
      choices.push(choice);
    });
    credit.append(strip);
  }
  function stop(){
    clearInterval(timer);
    timer=null;
    play.textContent='Play';
  }
  function draw(){
    magnify(false);
    room.dataset.scene=index;
    const item=slides[index];
    dialog.querySelector('header span').textContent=(hero?'Maker spotlight':'Gallery')+'   /   '+(index+1)+' of '+slides.length;
    dialog.querySelector('small').textContent=hero?'Featured work':item.artist;
    if(hero){
      credit.querySelector('.spotlight-byline img').src=item.portrait;
      credit.querySelector('strong').textContent=item.artist;
      credit.querySelector('.spotlight-byline span').textContent=item.role;
      choices.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
    }
    dialog.querySelector('h2').textContent=item.title;
    const link=dialog.querySelector('a');
    link.href=item.href;
    link.textContent=hero?'View maker’s portfolio ↗':'View portfolio & request work ↗';
    room.replaceChildren();
    for(const shift of hero?[0]:[-1,0,1]){
      const slide=slides[(index+shift+slides.length)%slides.length];
      const frame=document.createElement('div');
      frame.className=shift<0?'west':shift?'east':'centre';
      const img=new Image();
      img.src=slide.image;
      img.alt=shift?'':slide.title;
      frame.append(img);
      if(!hero && !shift && item.icon) frame.insertAdjacentHTML('beforeend',sketch(item.icon));
      room.append(frame);
    }
  }
  function advance(by){
    stop();
    index=(index+by+slides.length)%slides.length;
    draw();
  }
  function run(){
    if(timer) return stop();
    magnify(false);
    if(index===slides.length-1) advance(1);
    play.textContent='Pause';
    timer=setInterval(()=>{
      if(index===slides.length-1) return stop();
      index++;
      draw();
    },5000);
  }
  prev.onclick=()=>advance(-1);
  next.onclick=()=>advance(1);
  play.onclick=run;
  close.onclick=()=>dialog.close();
  dialog.onclose=stop;
  dialog.onkeydown=e=>{
    if(e.key==='ArrowRight') advance(1);
    if(e.key==='ArrowLeft') advance(-1);
  };
  let start;
  room.ontouchstart=e=>{start=e.touches[0]};
  room.ontouchend=e=>{
    if(room.classList.contains('magnify') || !start)return;
    const dx=e.changedTouches[0].clientX-start.clientX;
    if(Math.abs(dx)>55) advance(dx<0?1:-1);
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  // Preserve the original full-size photo controls without gating the story.
  function enlarge(at) {
    stop();
    index=at;
    draw();
    dialog.showModal();
    dialog.dispatchEvent(new Event('cf:panel-open',{bubbles:true}));
  }
  const section=inlineTour(hero?'story':'gallery',hero?'Maker spotlight':'Maker gallery',slides,canMove,enlarge);
  if(hero) {
    const {buildCity}=await import('./city.js');
    buildCity([...document.querySelectorAll('.cf-discover a')],document.querySelector('#promoted'),canMove,section);
  }
  else {
    document.querySelector('#imagined-studios').before(section);
    const grid=document.querySelector('#allProfiles');
    function matchDirectory(){
      const cards=[...grid.querySelectorAll('.mk-card')];
      const focus=cards.map(card=>works.findIndex(work=>work.maker===card.dataset.maker)).find(i=>i>=0);
      section.hidden=focus===undefined;
      if(!section.hidden) section.dispatchEvent(new CustomEvent('cf:focus-work',{detail:focus}));
    }
    new MutationObserver(matchDirectory).observe(grid,{childList:true});
    matchDirectory();
  }
}
