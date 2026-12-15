import {sceneScroll} from './scene-scroll.js';
import {viewMotion} from './view-motion.js';
import {facade,mapFinishes} from './map-fronts.js';
import {inlineTour} from './tour.js';
// A hand-cut streetscape. Destinations and photographs come from the live category links.
export function buildCity(links, host, canMove, story) {
  const city=document.createElement('section');
  city.className='paper-district';
  city.setAttribute('aria-label','Explore CRAFTIFIED');
  city.innerHTML=`<div class="cf-heading"><div class="scene-switch" role="group" aria-label="Choose a view">
      <button type="button" data-view="story">Maker spotlight</button>
      <button type="button" data-view="street">Paper City</button>
      <button type="button" data-view="map">Map</button>
    </div>
    <div class="district-controls">
      <select aria-label="Paper City scene"><option value="normal">Classic</option><option value="lamps">Diwali</option><option value="colour">Holi</option><option value="snow">Winter</option><option value="rain">Monsoon</option></select><button aria-label="Previous shops">←</button><button aria-label="Next shops">→</button></div></div>
    <div class="paper-city">
      ${mapFinishes}
      <div class="district-sky" aria-hidden="true"><i></i><b>✦</b><b>✦</b><b>✦</b></div>
      <div class="district-road" role="group" aria-label="Explore the neighbourhood"></div>
      <div class="map-route">
        <output aria-live="polite"></output>
        <input type="range" min="0" step="1" aria-label="Choose a shop">
        <small></small>
      </div>
    </div>`;
  const street=city.querySelector('.district-road');
  const palettes=[['#c48a68','#602937'],['#bbc1b1','#234843'],['#dfb994','#684737'],['#be948a','#423149']];
  const stores=links.map(a=>[a.textContent.trim(),a.href,a.querySelector('img').getAttribute('src')]);
  stores.splice(2,0,['Makers','profiles.html','/assets/images/real-works/aditi_work3.jpeg']);
  stores.push(['Mentors','mentor-booking.html','/assets/icons/skills/mentors.svg']);
  stores.forEach(([name,url,photo],index)=>{
    const shop=document.createElement('a');
    shop.href=url;
    shop.style.setProperty('--wall',palettes[index%4][0]);
    shop.style.setProperty('--trim',palettes[index%4][1]);
    shop.innerHTML=facade(index);
    shop.draggable=false;
    // Keep the vector shell until its transparent Cycles render loads.
    const shell=shop.querySelector('.baked-front');
    shell.addEventListener('load',()=>shop.classList.add('has-bake'),{once:true});
    shop.querySelector('img').src=photo;
    shop.querySelector('span').textContent=name;
    street.append(shop);
  });
  const walker=document.createElement('div');
  walker.className='city-walker';
  walker.setAttribute('aria-hidden','true');
  walker.innerHTML='<i></i><b></b><b></b>';
  city.querySelector('.paper-city').append(walker);
  host.after(city);
  const [prev,next]=city.querySelectorAll('.district-controls button');
  const tour=inlineTour('street','3D tour',stores.map(([title,href,image])=>({title,href,image,artist:'Paper City'})),canMove);
  const map=city.querySelector('.paper-city');
  map.before(story,tour);
  tour.append(map);
  const views={story,street:tour};
  story.addEventListener('cf:ready',()=>{
    const pre=()=>{if(canMove())tour.dispatchEvent(new Event('cf:prewarm'));};
    if(window.requestIdleCallback)setTimeout(()=>requestIdleCallback(pre,{timeout:900}),450);
    else setTimeout(pre,700);
  },{once:true});
  const controls=city.querySelector('.district-controls');
  const switches=city.querySelectorAll('[data-view]');
  const shops=[...street.children];
  const route=map.querySelector('.map-route');
  const slider=route.querySelector('input');
  slider.max=shops.length-1;
  let selected=0, destination=null, rest, drag, suppressClick=false;
  const maxScroll=()=>Math.max(0,street.scrollWidth-street.clientWidth);
  const positionFor=index=>maxScroll()*index/(shops.length-1);
  function nearestShop(left){
    const max=maxScroll();
    if(!max)return selected;
    return Math.round(Math.min(1,Math.max(0,left/max))*(shops.length-1));
  }
  function align(){
    if(map.hidden||tour.inert)return;
    destination=null;
    street.scrollTo({left:positionFor(selected),behavior:'instant'});
    update();
  }
  const transition=viewMotion(city,views,canMove);
  let current;
  function selectView(name,guided=false,shop){
    if(name===current)return;
    current=name;
    // A single camera and canvas survive the change of controls.
    const layout=()=>{
      map.hidden=name!=='map';
      tour.classList.toggle('is-map',!map.hidden);
      tour.setAttribute('aria-label',map.hidden?'Paper City':'City map');
      tour.dispatchEvent(new CustomEvent('cf:overview',{detail:{map:!map.hidden,guided,shop}}));
      for(const button of switches)button.setAttribute('aria-pressed',String(button.dataset.view===name));
      controls.hidden=name==='story';
      prev.hidden=next.hidden=name!=='map';
      if(name==='map')align();
      else clearTimeout(rest);
    };
    transition(name==='map'?'street':name,layout,guided);
  }
  for(const button of switches)button.onclick=()=>selectView(button.dataset.view);
  selectView('story');
  function markShop(index){
    selected=index;
    slider.value=index;
    slider.setAttribute('aria-valuetext',stores[index][0]);
    route.querySelector('output').textContent=stores[index][0];
    route.querySelector('small').textContent=(index+1)+' / '+stores.length;
    for(const [i,shop] of [...street.children].entries()){
      shop.classList.toggle('shop-arrival',i===index);
      if(i===index)shop.setAttribute('aria-current','location');
      else shop.removeAttribute('aria-current');
    }
  }
  markShop(0);
  tour.addEventListener('cf:shop',e=>markShop(e.detail));
  function visit(index){
    tour.dispatchEvent(new CustomEvent('cf:travel',{detail:index}));
  }
  function seek(index,instant=false){
    index=Math.max(0,Math.min(shops.length-1,index));
    destination=index;
    visit(index);
    street.scrollTo({left:positionFor(index),behavior:instant||!canMove()?'instant':'smooth'});
    update();
  }
  tour.addEventListener('cf:pick-shop',e=>{
    if(map.hidden || tour.inert || !shops[e.detail])return;
    const keyboard=document.activeElement?.matches('.city-pins button:focus-visible');
    destination=null;
    selectView('street',false,e.detail);
    if(keyboard)tour.querySelector('.tour-caption a').focus({preventScroll:true});
  });
  slider.oninput=()=>seek(Number(slider.value),true);
  street.addEventListener('keydown',e=>{
    const from=shops.indexOf(e.target.closest('a'));
    const goal={ArrowLeft:from-1,ArrowRight:from+1,Home:0,End:shops.length-1}[e.key];
    if(goal===undefined||from<0||e.altKey||e.metaKey||e.ctrlKey)return;
    e.preventDefault();
    const index=Math.min(shops.length-1,Math.max(0,goal));
    shops[index].focus({preventScroll:true});
    if(selected!==index)seek(index);
  });
  street.addEventListener('focusin',e=>{
    const shop=e.target.closest('a');
    if(shop && shop.matches(':focus-visible'))seek(shops.indexOf(shop));
  });
  const scene=city.querySelector('select');
  const sky=city.querySelector('.district-sky');
  scene.onchange=()=>{
    city.dataset.scene=scene.value;
    tour.dispatchEvent(new CustomEvent('cf:climate',{detail:scene.value}));
    city.dispatchEvent(new CustomEvent('cf:weather',{bubbles:true,detail:scene.value}));
    sky.querySelectorAll('em').forEach(node=>node.remove());
    if(scene.value==='normal')return;
    for(let i=0;i<18;i++){
      const piece=document.createElement('em');
      piece.textContent=scene.value==='snow'?'❄':'';
      piece.style.left=(i*37%99)+'%';
      piece.style.top=(i*13%39)+'%';
      piece.style.animationDelay=(i%7)*.12+'s';
      sky.append(piece);
    }
  };
  function update(){
    const max=maxScroll();
    prev.disabled=street.scrollLeft<2;
    next.disabled=street.scrollLeft>=max-2;
    city.style.setProperty('--pan',canMove()?(-street.scrollLeft*.10)+'px':'0px');
  }
  for(const [button,dir] of [[prev,-1],[next,1]]){
    button.onclick=()=>seek(selected+dir*Math.max(1,Math.floor(street.clientWidth*.74/shops[0].offsetWidth)));
  }

  // Touch and trackpads retain native inertia and vertical page scrolling.
  // Mouse dragging uses capture only once the pointer leaves the click threshold.
  street.addEventListener('wheel',()=>{destination=null;},{passive:true});
  street.addEventListener('pointerdown',e=>{
    suppressClick=false;
    destination=null;
    if(e.pointerType!=='mouse'||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,start:street.scrollLeft,last:e.clientX,time:e.timeStamp,speed:0};
  });
  street.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x;
    if(!suppressClick&&Math.abs(dx)<6)return;
    if(!suppressClick){
      street.setPointerCapture(e.pointerId);
      street.classList.add('is-dragging');
      suppressClick=true;
    }
    const dt=Math.max(4,e.timeStamp-drag.time);
    drag.speed+=((drag.last-e.clientX)/dt-drag.speed)*(1-Math.exp(-dt/38));
    drag.time=e.timeStamp;
    drag.last=e.clientX;
    street.scrollLeft=drag.start-dx;
  });
  function endDrag(){
    drag=null;
    street.classList.remove('is-dragging');
  }
  street.addEventListener('lostpointercapture',endDrag);
  street.addEventListener('pointerleave',()=>{if(!suppressClick)endDrag()});
  street.addEventListener('pointercancel',endDrag);
  street.addEventListener('pointerup',e=>{
    if(drag && suppressClick){
      // Project the release velocity through a short friction glide. Bound it
      // to one viewport, even when pointer events arrive in a burst.
      const limit=street.clientWidth*.8;
      const glide=canMove()?drag.speed*150*Math.exp(-(e.timeStamp-drag.time)/55):0;
      seek(nearestShop(street.scrollLeft+Math.max(-limit,Math.min(limit,glide))));
    }
    endDrag();
  });
  street.addEventListener('click',e=>{
    if(suppressClick&&e.detail){e.preventDefault();suppressClick=false;}
  },true);
  street.addEventListener('scroll',()=>{
    if(map.hidden||tour.inert)return;
    update();
    clearTimeout(rest);
    rest=setTimeout(()=>{
      if(map.hidden||tour.inert||drag)return;
      const index=destination??nearestShop(street.scrollLeft);
      destination=null;
      if(index!==selected)visit(index);
      shops[index].dispatchEvent(new Event('cf:shop-arrival',{bubbles:true}));
    },150);
  },{passive:true});
  new ResizeObserver(align).observe(street);
  sceneScroll(city,selectView,canMove);
}
