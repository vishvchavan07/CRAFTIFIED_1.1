const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const canMove = () => !reduced.matches && !navigator.connection?.saveData;
const $ = selector => document.querySelector(selector);
const paths = {
  art:'M48 91 Q63 56 48 43 C-3 30 31 1 48 36 C39 -5 79 0 57 37 C92 1 97 49 58 46 C100 67 57 82 52 51 C36 87 8 51 44 45 M53 80 Q55 58 81 63 Q69 81 53 80',
  electronics:'M19 61 V47 A31 31 0 0 1 81 47 V61 M13 52 Q18 43 30 46 V80 Q13 80 13 68 Z M87 52 Q82 43 70 46 V80 Q87 80 87 68 Z M25 39 Q50 -1 75 39',
  home:'M14 85 H86 M32 81 C-6 53 55 40 34 19 Q50 12 66 19 C45 40 106 53 68 81 Z M35 20 Q50 27 65 20 M26 52 Q50 63 74 52 M22 61 Q50 72 78 61',
  clothing:'M36 16 L14 30 7 51 24 59 29 46 27 84 H73 L71 46 76 59 93 51 86 30 64 16 Q50 41 36 16 M30 76 H70 M34 21 Q50 47 66 21',
  formals:'M31 22 L12 32 9 76 23 79 29 45 26 85 H44 L51 73 57 85 H75 L71 45 77 79 91 76 88 32 69 22 M50 65 L23 37 32 35 26 29 39 13 50 65 61 13 74 29 68 35 77 37 50 65 M60 60 H69',
  manuals:'M50 82 Q34 69 9 73 V24 Q33 19 50 35 Q67 19 91 24 V73 Q66 69 50 82 V35 M17 37 L39 43 M17 47 L39 53 M17 57 L39 63 M61 43 L82 36 M61 53 L82 46 M61 63 L82 56',
  lab:'M35 13 H65 M40 13 V40 L17 76 Q14 86 25 86 H75 Q86 86 83 76 L60 40 V13 M28 60 Q45 50 55 59 T72 60 M44 70 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M54 48 a3 3 0 1 0 0.1 0',
  fest:'M50 88 C-16 74 15 30 50 80 C3 34 39 1 50 74 C61 1 97 34 50 80 C85 30 116 74 50 88 M50 60 Q25 37 50 9 Q75 37 50 60',
  other:'M14 38 H86 V50 H14 Z M20 50 V83 H80 V50 M45 83 V38 H55 V83 M50 38 C-9 22 44 -9 50 38 C56 -9 109 22 50 38',
  guitar:'M60 35 Q43 22 39 43 Q38 53 26 52 C-7 58 43 110 51 80 Q51 66 64 65 Q84 60 65 41 L90 15 85 10 Z M43 53 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M28 65 L39 76 M35 70 L87 13',
  yarn:'M7 82 C24 52 46 108 74 70 A31 31 0 1 0 25 30 A31 31 0 0 0 74 70 M20 44 Q52 39 58 19 M21 56 Q56 45 67 23 M29 68 Q64 49 74 30 M43 60 Q63 60 79 43 M34 27 L42 33',
  pen:'M14 86 L25 61 72 14 86 28 39 75 Z M25 61 L39 75 M63 23 L77 37 M29 86 Q50 73 67 83 T90 73',
  film:'M12 22 H88 V78 H12 Z M12 33 H88 M12 67 H88 M43 40 L61 50 43 60 Z M24 22 V33 M44 22 V33 M64 22 V33 M24 67 V78 M44 67 V78 M64 67 V78'
};
const sketch = key => '<svg class="cf-sketch" aria-hidden="true" viewBox="0 0 100 100"><path pathLength="1" d="'+paths[key]+'"/></svg>';
const hero = $('.cf-cover');
const categories = document.querySelectorAll('.cf-category[data-category],.cf-discover a');
for (const element of categories) {
  const key = element.dataset.category || (element.href && new URL(element.href).searchParams.get('category'));
  if (!paths[key]) continue;
  const image = element.querySelector('img');
  const frame = document.createElement('span');
  frame.className = 'cf-print';
  frame.dataset.motif=key;
  image.before(frame);
  frame.append(image);
  frame.insertAdjacentHTML('beforeend',sketch(key));
}
let current;
function illustrate(frame) {
  if (!canMove() || !frame) return;
  current?.classList.remove('drawing');
  frame.classList.add('drawing');
  current = frame;
}
document.addEventListener('pointerover', e => {
  const frame = e.target.closest('.cf-print');
  if (frame && !frame.contains(e.relatedTarget)) illustrate(frame);
});
document.addEventListener('focusin', e => illustrate(e.target.querySelector('.cf-print')));
if (matchMedia('(hover:none)').matches) {
  const visible = new IntersectionObserver(entries => {
    const hit = entries.find(e=>e.isIntersecting);
    if (hit) illustrate(hit.target);
  },{threshold:.6,rootMargin:'-8% -25%'});
  document.querySelectorAll('.cf-print').forEach(el=>visible.observe(el));
}

if (hero) {
  hero.insertAdjacentHTML('beforeend','<div class="cf-light" aria-hidden="true"></div>');
  const light = hero.querySelector('.cf-light');
  hero.onpointermove = e => {
    if (!canMove() || e.pointerType !== 'mouse') return;
    const rect = hero.getBoundingClientRect();
    light.style.setProperty('--x', (e.clientX-rect.left)+'px');
    light.style.setProperty('--y', (e.clientY-rect.top)+'px');
    const pet=hero.querySelector('.cf-ink-pet');
    if(pet){
      const box=pet.getBoundingClientRect();
      const gaze=Math.atan2(e.clientY-box.y-box.height*.4,e.clientX-box.x-box.width*.5);
      pet.style.setProperty('--look-x',Math.cos(gaze)*6+'px');
      pet.style.setProperty('--look-y',Math.sin(gaze)*8+'px');
    }
  };
  const trail = document.createElement('div');
  trail.className='cf-ink-trail';
  trail.setAttribute('aria-hidden','true');
  trail.innerHTML='<svg viewBox="0 0 30 700" preserveAspectRatio="none"><path pathLength="1" d="M1 0 C48 130 -22 159 15 320 S-6 500 13 635 Q31 601 23 577 Q6 598 13 635 Q22 682 3 698"/></svg>';
  hero.parentNode.append(trail);
}

function play(node,frames,duration=260,easing='cubic-bezier(0.22, 1, 0.36, 1)') {
  if (node && canMove() && node.animate) node.animate(frames,{duration,easing});
}

function triggerRipple(control,event) {
  if (!canMove() || !control || event.pointerType === 'keyboard' || event.button > 0) return;
  const style = getComputedStyle(control);
  if (style.position === 'static') control.classList.add('cf-ripple-host');
  const rect = control.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const size = Math.max(rect.width,rect.height) * 2.1;
  const wave = document.createElement('span');
  wave.className = 'cf-ripple-wave';
  wave.setAttribute('aria-hidden','true');
  wave.style.setProperty('--rx', `${event.clientX ? event.clientX - rect.left : rect.width / 2}px`);
  wave.style.setProperty('--ry', `${event.clientY ? event.clientY - rect.top : rect.height / 2}px`);
  wave.style.setProperty('--r-size', `${size}px`);
  control.append(wave);
  const cleanup = () => wave.remove();
  wave.addEventListener('animationend',cleanup,{once:true});
  setTimeout(cleanup,460);
}

document.addEventListener('pointerdown',event=>{
  const control = event.target.closest('.cf-primary,.cf-search button,.cf-contact,.mk-open,.cf-exhibit-open,.cta-btn,.filter-pill,.maker-categories button,.scene-switch button');
  if (control && !control.disabled) triggerRipple(control,event);
});

document.addEventListener('click',event=>{
  const control = event.target.closest('button');
  if (!control) return;
  if (control.matches('.mk-save,.mk-copy,[data-cf-theme],.admin-tab,.cf-category,.maker-categories button'))
    play(control.querySelector('img') || control,{scale:[1,.86,1.09,1]},300,'cubic-bezier(0.34, 1.56, 0.64, 1)');
  if (control.closest('.mk-card') && control.matches('.mk-round,[data-position],[data-step]'))
    play(control.closest('[data-maker]')?.querySelector('.mk-art'),{opacity:[.35,1]});
});

document.addEventListener('invalid',e=>{
  if (!(e.target instanceof HTMLElement)) return;
  e.target.dataset.cfInvalid = 'true';
  play(
    e.target,
    {transform:['translate3d(0,0,0)','translate3d(-7px,0,0)','translate3d(6px,0,0)','translate3d(-4px,0,0)','translate3d(2px,0,0)','translate3d(0,0,0)']},
    300,
    'cubic-bezier(0.22, 1, 0.36, 1)'
  );
},true);
for (const evt of ['input','change']) {
  document.addEventListener(evt,e=>{
    if (e.target instanceof HTMLElement && e.target.dataset.cfInvalid) delete e.target.dataset.cfInvalid;
  },true);
}

const pillRects = new WeakMap();
function updatePillSlider(track,animate=true) {
  if (!track || track.offsetWidth <= 0) return;
  const active = track.querySelector(':scope > button[aria-pressed="true"], :scope > button.active, :scope > button[aria-selected="true"]');
  if (!active || active.offsetWidth <= 0) return;
  let slider = track.querySelector(':scope > .cf-pill-slider');
  if (!slider) {
    slider = document.createElement('span');
    slider.className = 'cf-pill-slider';
    slider.setAttribute('aria-hidden','true');
    track.prepend(slider);
  }
  const prev = pillRects.get(track);
  const next = {
    x: active.offsetLeft,
    y: active.offsetTop,
    w: active.offsetWidth,
    h: active.offsetHeight
  };
  slider.style.left = `${next.x}px`;
  slider.style.top = `${next.y}px`;
  slider.style.width = `${next.w}px`;
  slider.style.height = `${next.h}px`;
  track.dataset.cfPillTrack = 'ready';
  pillRects.set(track,next);
  if (animate && prev && canMove() && slider.animate && (prev.x !== next.x || prev.y !== next.y || prev.w !== next.w)) {
    const dx = prev.x - next.x;
    const dy = prev.y - next.y;
    const sx = prev.w / Math.max(next.w,1);
    const sy = prev.h / Math.max(next.h,1);
    slider.animate(
      [
        {transform:`translate3d(${dx}px,${dy}px,0) scale(${sx},${sy})`,transformOrigin:'top left'},
        {transform:'translate3d(0,0,0) scale(1,1)',transformOrigin:'top left'}
      ],
      {duration:280,easing:'cubic-bezier(0.34, 1.35, 0.64, 1)'}
    );
  }
}

function initPillTracks(root=document) {
  const tracks = root.querySelectorAll('.scene-switch,#mentorFilterBar');
  tracks.forEach(track=>{
    if (!track.dataset.cfPillBound) {
      track.dataset.cfPillBound = '1';
      track.addEventListener('click',()=>requestAnimationFrame(()=>updatePillSlider(track,true)));
      if ('ResizeObserver' in window) new ResizeObserver(()=>updatePillSlider(track,false)).observe(track);
    }
    updatePillSlider(track,false);
  });
}

function assignStagger(root=document) {
  const containers = root.querySelectorAll('.cf-grid,#marketplaceCards,#mentorCards,#allProfiles,#requests');
  containers.forEach(container=>{
    let index = 0;
    for (const child of container.children) {
      if (!child.dataset.cfStaggered) {
        child.dataset.cfStaggered = '1';
        child.style.setProperty('--cf-stagger',`${Math.min(index,9) * 40}ms`);
        index += 1;
      }
    }
  });
}

const revealObserver = canMove() && 'IntersectionObserver' in window
  ? new IntersectionObserver(entries=>{
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.dataset.cfReveal = 'visible';
        revealObserver.unobserve(entry.target);
      }
    },{threshold:0.12,rootMargin:'0px 0px -20px 0px'})
  : null;

function observeReveals(root=document) {
  if (!revealObserver) return;
  const vh = window.innerHeight || 800;
  root.querySelectorAll('.cf-step,.cf-studio-grid figure,.profile-section-card,.cf-explore > a').forEach((el,idx)=>{
    if (el.dataset.cfReveal) return;
    const rect = el.getBoundingClientRect();
    if (rect.top > vh * 0.96) {
      el.dataset.cfReveal = 'pending';
      el.style.setProperty('--cf-stagger',`${(idx % 6) * 40}ms`);
      revealObserver.observe(el);
    }
  });
}

function animateCounters(root=document) {
  if (!canMove()) return;
  root.querySelectorAll('.stat-card .num,.pts-val').forEach(node=>{
    if (node.dataset.cfCounted) return;
    const raw = (node.textContent || '').trim();
    const match = raw.match(/^([^0-9.-]*)([0-9][0-9,]*(?:\.[0-9]+)?)(.*)$/);
    if (!match) return;
    const [,prefix,numText,suffix] = match;
    const target = Number(numText.replaceAll(',',''));
    if (!Number.isFinite(target) || target <= 0) return;
    node.dataset.cfCounted = '1';
    const decimals = numText.includes('.') ? numText.split('.')[1].length : 0;
    const useCommas = numText.includes(',');
    const start = performance.now();
    const duration = 520;
    const tick = now=>{
      const t = Math.min(1,(now - start) / duration);
      const eased = t >= 1 ? 1 : 1 - Math.pow(2,-10 * t);
      const current = target * eased;
      const formatted = decimals
        ? current.toFixed(decimals)
        : (useCommas ? Math.round(current).toLocaleString('en-IN') : String(Math.round(current)));
      node.textContent = `${prefix}${formatted}${suffix}`;
      if (t < 1) requestAnimationFrame(tick);
      else node.textContent = raw;
    };
    requestAnimationFrame(tick);
  });
}

function initScrollHeader() {
  const topBar = document.querySelector('.cf-top');
  if (!topBar) return;
  let queued = false;
  const sync = ()=>{
    queued = false;
    topBar.dataset.cfScrolled = window.scrollY > 50 ? 'true' : 'false';
  };
  window.addEventListener('scroll',()=>{
    if (!queued) {
      queued = true;
      requestAnimationFrame(sync);
    }
  },{passive:true});
  sync();
}

function hydrateMotionPrimitives(runReveals=true) {
  initPillTracks();
  assignStagger();
  if (runReveals) observeReveals();
  animateCounters();
}

hydrateMotionPrimitives(true);
initScrollHeader();

let hydrationQueued = false;
const relevantTarget = node => {
  if (!(node instanceof Element)) return false;
  if (node.closest('#makerDialog,#creatorPaymentDialog,#creatorPreview,.cf-ripple-wave,.paper-piece,.paper-heart')) return false;
  return node.matches('.scene-switch,#mentorFilterBar,.cf-card,.mk-card,.mentor-card,.review-card,.stat-card,.pts-val') ||
    Boolean(node.querySelector('.scene-switch,#mentorFilterBar,.cf-card,.mentor-card,.review-card,.stat-card,.pts-val'));
};
const domObserver = new MutationObserver(records=>{
  if (hydrationQueued) return;
  let needsHydrate = false;
  for (const r of records) {
    if (r.target instanceof Element && r.target.matches('.cf-grid,#marketplaceCards,#mentorCards,#allProfiles,#requests')) {
      needsHydrate = true;
      break;
    }
    for (const added of r.addedNodes) {
      if (relevantTarget(added)) {
        needsHydrate = true;
        break;
      }
    }
    if (needsHydrate) break;
  }
  if (!needsHydrate) return;
  hydrationQueued = true;
  requestAnimationFrame(()=>{
    hydrationQueued = false;
    hydrateMotionPrimitives(false);
  });
});
if (document.body) domObserver.observe(document.body,{childList:true,subtree:true});

// Pass only geometry across a normal link navigation. Never intercept the click.
const transitionKey='cf-product-origin';
document.addEventListener('click',event=>{
  const link=event.target.closest('.cf-card a');
  if (!link || !link.querySelector('img') || !canMove() || event.metaKey || event.ctrlKey || event.shiftKey) return;
  const {left,top,width,height}=link.querySelector('img').getBoundingClientRect();
  try {
    sessionStorage.setItem(transitionKey,JSON.stringify({left,top,width,height,time:Date.now()}));
  } catch { /* Navigation also works without storage. */ }
});
const photo=$('.cf-detail figure img');
if (photo && canMove()) {
  let origin;
  try {
    origin=JSON.parse(sessionStorage.getItem(transitionKey));
    sessionStorage.removeItem(transitionKey);
  } catch { /* Storage disabled. */ }
  if(origin && Date.now()-origin.time<3500) {
    photo.decode().then(()=>{
      const box=photo.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const x=origin.left-box.left+(origin.width-box.width)/2;
      const y=origin.top-box.top+(origin.height-box.height)/2;
      play(photo,{transform:['translate('+x+'px,'+y+'px) scale('+origin.width/box.width+')','none']},340);
    }).catch(()=>{});
  }
}
if (hero || $('.makers-intro')) {
  const {exhibition}=await import('./exhibition.js');
  exhibition(hero,sketch,canMove);
}

// Illustrated processes are separate from the artists' actual portfolio photographs.
if ($('#imagined-studios')) {
  const processes=[
    ['Clay','home','A thrown vase','Centre the clay on the wheel, pull up the walls and shape the neck. The vessel dries before firing.'],
    ['Yarn','yarn','A crochet flower','Loop yarn into a ring, crochet each petal around it and stitch the petals together.'],
    ['Ink','pen','A mandala','Mark concentric circles, divide them into equal sectors and repeat the motif in ink.'],
    ['Cloth','clothing','A block print','Ink a carved block, press it onto cloth and line up each repeat with the last.'],
    ['Wood','guitar','An acoustic guitar','Bend the sides, join them to the soundboard and back, then fit the neck and strings.']
  ];
  const finishes=['home','art','fest','fest','guitar'];
  const lab=document.createElement('section');
  lab.className='cf-process';
  lab.innerHTML='<h2>See how it’s made</h2><div role="group" aria-label="Choose a material"></div><article aria-live="polite"></article>';
  $('#imagined-studios').after(lab);
  const back=$('#backToTop');
  if (back) {
    new IntersectionObserver(([entry])=>{
      back.classList.toggle('cf-inline-top',entry.isIntersecting);
      if (entry.isIntersecting) lab.append(back);
      else document.body.append(back);
    }).observe(lab);
  }
  const controls=lab.querySelector('div');
  const result=lab.querySelector('article');
  const material=[
    'M14 72 Q21 24 50 33 T86 72 Z M22 66 Q49 72 78 66',
    paths.yarn,
    'M50 12 C45 35 23 43 23 63 A27 27 0 0 0 77 63 C77 43 55 35 50 12 Z',
    'M14 22 H83 L74 75 H5 Z M24 22 L15 75 M73 22 L64 75',
    'M11 38 L73 20 89 57 27 77 Z M21 44 Q41 50 74 31 M29 61 Q61 40 75 47'
  ];
  processes.forEach(([label,tool,title,copy],i)=>{
    paths['start'+i]=material[i];
    const button=document.createElement('button');
    button.textContent=label;
    button.onclick=()=>{
      for(const option of controls.children) option.setAttribute('aria-pressed',String(option===button));
      result.innerHTML='<div class="cf-stage">'+sketch('start'+i)+sketch(tool)+sketch(finishes[i])+'</div><div><h3>'+title+'</h3><p>'+copy+'</p></div>';
    };
    controls.append(button);
  });
  controls.firstChild.click();
}

