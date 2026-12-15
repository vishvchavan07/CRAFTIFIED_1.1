'use strict';

window.createArtworkViewer = function createArtworkViewer(detail) {
  const pointers = new Map();
  let scale = 1, x = 0, y = 0, moved = false;
  const enlarged = () => detail.classList.contains('enlarged');

  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let vx=0,vy=0,frame=0,last=0;
  function halt(){
    cancelAnimationFrame(frame);
    frame=vx=vy=0;
  }
  // Integrate exponential drag exactly. A constrained axis stops at the edge.
  function glide(now){
    frame=0;
    if(!enlarged() || reduce.matches || document.hidden || !detail.closest('dialog[open]'))return halt();
    const dt=Math.max(0,Math.min(.05,(now-last)/1000));
    last=now;
    const drag=Math.exp(-10*dt);
    x+=vx*(1-drag)/10;
    y+=vy*(1-drag)/10;
    vx*=drag;vy*=drag;
    draw();
    if(Math.hypot(vx,vy)>8)frame=requestAnimationFrame(glide);
    else halt();
  }
  function draw() {
    const art = detail.querySelector('.mk-art');
    const clamp = (value, max) => Math.max(-max, Math.min(max, value));
    const fit = Math.min(art.clientWidth / art.naturalWidth, art.clientHeight / art.naturalHeight);
    if (Number.isFinite(fit)) {
      const beforeX=x,beforeY=y;
      x = clamp(x, Math.max(0, (art.naturalWidth * fit * scale - art.clientWidth) / 2));
      y = clamp(y, Math.max(0, (art.naturalHeight * fit * scale - art.clientHeight) / 2));
      if(beforeX!==x)vx=0;
      if(beforeY!==y)vy=0;
    }
    art.style.transform = enlarged() ? 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')' : '';
    const reset = detail.querySelector('[data-zoom="0"]');
    reset.textContent = Math.round(scale * 100) + '%';
    reset.setAttribute('aria-label', reset.textContent + ' · Reset zoom');
  }

  function zoom(next, dx = 0, dy = 0) {
    halt();
    const previous = scale;
    scale = Math.max(1, Math.min(5, next));
    x = (x - dx) * scale / previous + dx;
    y = (y - dy) * scale / previous + dy;
    draw();
  }

  function resetScale() {
    halt();
    pointers.clear();
    x = y = 0;
    scale = 1;
    draw();
  }

  function setExpanded(open) {
    detail.classList.toggle('enlarged', open);
    const cover = detail.querySelector('.mk-cover');
    cover.setAttribute('aria-label', open ? 'Return to portfolio' : 'Enlarge artwork');
    resetScale();
    if (open) zoom(1.5);
  }

  detail.addEventListener('pointerdown', event => {
    const cover = event.target.closest('.mk-cover');
    if (!cover) return;
    if (!pointers.size) moved = false;
    if (!enlarged()) return;
    halt();
    pointers.set(event.pointerId, event);
    cover.setPointerCapture(event.pointerId);
  });
  detail.addEventListener('pointermove', event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const dx = event.clientX - previous.clientX, dy = event.clientY - previous.clientY;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    pointers.set(event.pointerId, event);
    if (pointers.size === 2) {
      const other = [...pointers.values()].find(point => point !== event);
      const distance = point => Math.hypot(other.clientX - point.clientX, other.clientY - point.clientY);
      // Keep the same artwork pixel beneath the moving pinch midpoint.
      const box=event.target.closest('.mk-cover').getBoundingClientRect();
      const midX=(event.clientX+other.clientX-box.left-box.right)/2;
      const midY=(event.clientY+other.clientY-box.top-box.bottom)/2;
      x+=dx/2;y+=dy/2;
      zoom(scale * distance(event) / Math.max(1, distance(previous)),midX,midY);
    } else {
      const dt=Math.max(5,event.timeStamp-previous.timeStamp);
      const gain=1-Math.exp(-dt/30);
      const speed=d=>Math.max(-1600,Math.min(1600,d*1000/dt));
      vx+=(speed(dx)-vx)*gain;
      vy+=(speed(dy)-vy)*gain;
      x += dx;
      y += dy;
      draw();
    }
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    detail.addEventListener(name, event => {
      const point=pointers.get(event.pointerId);
      if(!point)return;
      pointers.delete(event.pointerId);
      if(name!=='pointerup'||pointers.size||reduce.matches||navigator.connection?.saveData)return halt();
      const decay=Math.exp(-Math.max(0,event.timeStamp-point.timeStamp)/42);
      vx*=decay;vy*=decay;
      if(Math.hypot(vx,vy)>35){
        last=performance.now();
        frame=requestAnimationFrame(glide);
      }
    });
  }
  new ResizeObserver(()=>{if(enlarged()&&detail.querySelector('.mk-art'))draw();}).observe(detail);
  detail.addEventListener('click', event => {
    if (moved && event.detail && event.target.closest('.mk-cover')) {
      event.stopImmediatePropagation();
      moved = false;
    }
    const button = event.target.closest('[data-zoom]');
    if (button) {
      const step = Number(button.dataset.zoom);
      if (step) zoom(scale + step * 0.5);
      else resetScale();
    }
  }, true);
  detail.addEventListener('wheel', event => {
    if (!enlarged() || event.ctrlKey) return;
    event.preventDefault();
    const bounds = detail.getBoundingClientRect();
    zoom(scale - Math.sign(event.deltaY) * 0.25,
      event.clientX - bounds.left - bounds.width / 2, event.clientY - bounds.top - bounds.height / 2);
  }, {passive: false});
  detail.addEventListener('keydown', event => {
    if (!enlarged() || event.ctrlKey || event.metaKey) return;
    if (['+', '=', '-'].includes(event.key)) zoom(scale + (event.key === '-' ? -0.5 : 0.5));
    if (event.key === '0') resetScale();
  });
  return {toggle: () => setExpanded(!enlarged()), reset: () => setExpanded(false), resetScale};
};
