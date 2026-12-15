'use strict';

window.initMakerDirectory = function initMakerDirectory(profiles, sellers) {
  const escape = KKApi.escape;
  const grid = document.getElementById('allProfiles');
  const home = !!grid.closest('#homeMakers');
  const search = document.getElementById('profileSearch');
  const categories = document.getElementById('filterBar');
  const filters = document.getElementById('makerFilters');
  const filterToggle = document.getElementById('filterToggle');
  const savedToggle = document.getElementById('savedMakers');
  const storageKey = 'cf-saved-makers:' + (KKState.kk_current_user?._id || 'guest');
  const saved = new Set();
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(stored)) stored.forEach(id => saved.add(id));
  } catch {
    document.getElementById('saveStatus').textContent = 'Saved makers are available for this visit only.';
  }
  const verified = document.getElementById('verifiedOnly');
  const sort = document.getElementById('makerSort');
  const maximum = document.getElementById('makerMax');
  const dialog = document.getElementById('makerDialog');
  const detail = dialog.querySelector('.maker-detail');
  let url = new URL(location.href);
  let params = url.searchParams;
  const disciplines = {
    art: /paint|illustrat|sketch|mandala|drawing|pen art|digital art|portrait art|calligraphy/i,
    craft: /craft|resin|handmade|crochet|knit|ceramic|woodwork|jewel|textile|pottery|embroidery/i,
    writing: /writ|poet|shayari|literature|copywriting/i,
    photo: /photo|video|film|reel|cinema/i
  };
  const categoryNames = Object.fromEntries(Array.from(categories.children, option => [option.dataset.filter, option.textContent]));
  const compact = document.getElementById('compactDiscipline');
  compact.replaceChildren(...Object.entries(categoryNames).map(([key, label]) => new Option(label, key)));
  compact.onchange = () => categories.querySelector('[data-filter="' + compact.value + '"]').click();
  const domain=document.getElementById('makerDomain');
  const profession=document.getElementById('makerProfession');
  const domains=CFSkills.domains;
  for(const d of domains)domain.add(new Option(d.label,d.id));
  function setProfessions(value){
    profession.replaceChildren(new Option('All professions',''));
    for(const d of domains.filter(d=>!domain.value||d.id===domain.value)){
      const group=document.createElement('optgroup');
      group.label=d.label;
      for(const role of d.roles)group.append(new Option(role,role));
      profession.append(group);
    }
    profession.value=value;
    if(!profession.value)profession.value='';
  }
  domain.addEventListener('input',()=>setProfessions(''));
  const covers = ['gauri', 'aditi', 'sanika', 'pratiksha', 'samyak', 'vishv'];
  const amount = value => '₹' + Number(value).toLocaleString('en-IN');
  const icon = name => `<img class="mk-icon" src="/assets/icons/${name}.svg" alt="">`;
  let makers,verifiedCount;
  function rebuild(){
  const verifiedEmails = new Set(KKState.kk_users.filter(user => user.verifiedBadge).map(user => user.email));
  makers = profiles.map(profile => {
    const gallery = (profile.gallery || []).filter(work => work.src);
    const taxonomy=CFSkills.classify(profile);
    const skills = [profile.title, ...(profile.hobbies || []), ...(profile.roles || [])].join(' ');
    const groups = Object.keys(disciplines).filter(group => disciplines[group].test(skills));
    const feedback = KKFeedback.getStatsForUser(profile.email || profile.id + '@example.com');
    const priceRange = sellers.includes(profile) ? null : profile.priceRange;
    return {
      ...profile,
      gallery,
      assisted:profile.disclosure==='assisted'||gallery.some(g=>g.disclosure==='assisted'),
      taxonomy,
      groups,
      priceRange,
      cover: ['gauri', 'aditi'].includes(profile.id) && gallery.length > 1 ? 1 : 0,
      verified: profile.verifiedBadge || verifiedEmails.has(profile.email),
      rating: feedback.count ? feedback.avg : profile.rating,
      reviews: feedback.count || profile.reviews || 0,
      keywords: [profile.name, skills, profile.bio, ...taxonomy.tags,...domains.filter(d=>taxonomy.groups.includes(d.id)).map(d=>d.label), profile.price, ...groups.map(group => categoryNames[group]), ...gallery.map(work => work.title)].join(' ').toLowerCase()
    };
  }).sort((first, second) => {
    const uDiff = (second.unwiredPreview ? 1 : 0) - (first.unwiredPreview ? 1 : 0);
    if (uDiff) return uDiff;
    return covers.indexOf(first.id) - covers.indexOf(second.id);
  });

  const suggestions = new Set([...Object.values(categoryNames).slice(1), ...makers.flatMap(maker =>
    [maker.name, ...maker.taxonomy.tags, ...(maker.hobbies || []), ...maker.gallery.map(work => work.title)])]);
  document.getElementById('makerSuggestions').replaceChildren(...Array.from(suggestions, value => new Option(value)));
  verifiedCount = makers.filter(maker => maker.verified).length;
  document.getElementById('verifiedCount').textContent = '(' + verifiedCount + ')';

  }
  rebuild();
  document.addEventListener('cf:makers',()=>{rebuild();render();});
  function saveButton(maker) {
    return `<button type="button" class="mk-save" aria-label="Save ${escape(maker.name)} on this device" aria-pressed="${saved.has(maker.id)}">${icon('heart')}</button>`;
  }

  function toggleSaved(id) {
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    const status = document.getElementById('saveStatus');
    try {
      localStorage.setItem(storageKey, JSON.stringify([...saved]));
      status.textContent = saved.has(id) ? 'Maker saved on this device' : 'Maker removed from saved';
    } catch {
      status.textContent = 'Device storage unavailable. Changes apply to this visit only.';
    }
    for (const button of document.querySelectorAll('.mk-save')) {
      if (button.closest('[data-maker]').dataset.maker === id) button.setAttribute('aria-pressed', String(saved.has(id)));
    }
    if (savedToggle.ariaPressed === 'true' && !dialog.open) render();
    else updateSavedCount();
  }

  function updateSavedCount() {
    const count = makers.filter(maker => saved.has(maker.id)).length;
    savedToggle.querySelector('span').textContent = count ? 'Saved (' + count + ')' : 'Saved';
    savedToggle.setAttribute('aria-label', count + ' saved makers on this device');
  }

  function updateUrl() {
    url.hash = location.hash;
    if (location.href !== url.href) history.replaceState(history.state, '', url);
  }

  function ratingDetails(maker) {
    if (!maker.rating) return '';
    const scores = KKState.kk_feedback.filter(entry => entry.targetEmail === maker.email);
    const body = scores.length ? [5, 4, 3, 2, 1].map(score => {
      const count = scores.filter(entry => entry.rating === score).length;
      return `<div class="mk-score">${score} stars <meter value="${count}" max="${scores.length}"></meter> ${count}</div>`;
    }).join('') : maker.review ? `<blockquote>${escape(maker.review)}</blockquote>` : '';
    return `<details class="mk-reviews mk-scores"><summary>Ratings · ${escape(maker.rating)} / 5 (${maker.reviews})</summary>${body}</details>`;
  }

  function skillIcon(skill) {
    if (/photograph|camera|video|reel|shoot/i.test(skill)) return icon('camera');
    if (/pen|writ|poetry|shayari|sketch|drawing|letter/i.test(skill)) return icon('pen-line');
    if (/paint|brush|portrait/i.test(skill)) return icon('paintbrush');
    if (/crochet|knit|wool|handmade/i.test(skill)) return icon('scissors');
    return icon('palette');
  }

  function identity(maker, expanded = false) {
    const badge = maker.verified ? '<img class="verified-mark" src="/assets/icons/badge-check.svg" alt="Verified seller">' : '';
    const rating = maker.rating ? `<button type="button" class="mk-rating" aria-label="View ratings for ${escape(maker.name)}"><img src="/assets/icons/star.svg" alt=""> ${escape(maker.rating)} <small>(${maker.reviews})</small></button>` : '';
    return `<div class="mk-identity">
      <img class="mk-avatar" src="${escape(maker.image)}" loading="lazy" alt="">
      <h2 ${expanded ? 'id="makerName"' : ''}>${expanded ? escape(maker.name) : `<button ${home?'data-book-profile="'+escape(maker.id)+'"':''}>${escape(maker.name)}</button>`}${badge}</h2>
      <div class="mk-title">${escape(maker.title)}</div>
      ${rating}
    </div>`;
  }

  function galleryMarkup(maker, index, expanded = false) {
    const work = maker.gallery[index];
    const total = maker.gallery.length;
    const name = escape(maker.name);
    if(!total){
      const icon=maker.taxonomy.groups[0]||'art';
      const empty='<img src="/assets/icons/skills/'+icon+'.svg" alt=""><span>No work shared yet</span>';
      return '<div class="mk-gallery missing-work" data-index="0">'+(expanded?empty:saveButton(maker)+'<button class="mk-cover" aria-label="View '+name+'">'+empty+'</button>')+'</div>';
    }
    const action = expanded ? 'Enlarge artwork' : 'View ' + name + '’s portfolio';
    return `<div class="mk-gallery" data-index="${index}">
      ${expanded ? '' : saveButton(maker)}
      <button class="mk-cover" aria-label="${action}">
        <img class="mk-art" src="${escape(work?.src || maker.image)}" alt="${escape(work?.title || maker.name)}" loading="lazy">
      </button>
      ${expanded ? `<button type="button" class="mk-expand mk-round" aria-label="Open artwork viewer">${icon('maximize-2')}</button>` : ''}
      ${total > 1 ? `<button class="mk-round mk-prev" aria-label="Previous work by ${name}" data-step="-1">${icon('chevron-left')}</button>
        <button class="mk-round mk-next" aria-label="Next work by ${name}" data-step="1">${icon('chevron-right')}</button>
        <div class="mk-progress">${maker.gallery.map((entry, position) =>
          `<button type="button" aria-label="Work ${position + 1} of ${total}" aria-pressed="${position === index}" data-position="${position}"></button>`).join('')}</div>` : ''}
      ${expanded ? '<div class="zoom-tools"><button type="button" data-zoom="-1" aria-label="Zoom out">' + icon('zoom-out') + '</button><button type="button" data-zoom="0">100%</button><button type="button" data-zoom="1" aria-label="Zoom in">' + icon('zoom-in') + '</button></div>' : ''}
      ${expanded ? `<span class="mk-count" aria-hidden="true">${index+1} / ${total || 1}</span>` : ''}
      <span class="mk-caption" aria-live="polite">${escape(work?.title || '')}</span>
    </div>`;
  }

  function card(maker) {
    const service = maker.price?.split(/ from /i)[0];
    const price = maker.priceRange ? (service ? escape(service) + ' from ' : 'From ') +
      '<strong>' + amount(maker.priceRange.min) + '</strong>' : 'Price on request';
    const stampParts = [
      maker.studioBrand || '',
      maker.works ? maker.works + ' works' : (maker.gallery.length ? maker.gallery.length + (maker.gallery.length === 1 ? ' piece' : ' pieces') : ''),
      maker.responseTime || maker.location || ''
    ].filter(Boolean);
    return `<div class="mk-card" data-maker="${escape(maker.id)}">
      ${galleryMarkup(maker, maker.cover)}
      ${identity(maker)}
      <div class="mk-work-info">
      ${maker.unwiredPreview ? '<span class="cf-unwired-tag">Instant Preview · Unwired DB</span>' : ''}
      ${stampParts.length ? '<span class="mk-work-total">'+escape(stampParts.join(' · '))+'</span>' : ''}
      <div class="mk-specialties">${maker.assisted?'<strong>Includes AI-assisted work</strong><br>':''}${(maker.hobbies || []).slice(0, 2).map(escape).join(' · ')}</div>
      </div>
      <div class="mk-actions"><span>${price}</span>
        <button class="mk-open">View portfolio ${icon('arrow-up-right')}</button>
      </div>
    </div>`;
  }

  // Reveal in reading order as rows enter. On a phone, each card gets
  // its own entrance instead of playing the entire sequence off screen.
  const arrivals=new Map();
  let observer;
  function stopArrival(card){
    arrivals.get(card)?.cancel();
    arrivals.delete(card);
  }
  function stopReveals(){
    observer?.disconnect();
    for(const card of arrivals.keys())stopArrival(card);
  }
  function revealMakers(replay=false){
    stopReveals();
    if(!motionAllowed() || !window.IntersectionObserver || !grid.animate)return;
    let nextStart=0;
    observer=new IntersectionObserver((entries,watcher)=>{
      if(observer!==watcher || !motionAllowed())return;
      const now=performance.now();
      for(const {target:card,isIntersecting} of entries){
        if(!isIntersecting)continue;
        watcher.unobserve(card);
        if(card.matches(':focus-within') || !card.isConnected)continue;
        const delay=Math.min(550,Math.max(0,nextStart-now));
        nextStart=now+delay+110;
        const animation=card.animate([
          {opacity:replay ? .35 : 0,transform:'perspective(1000px) translateY(28px) rotateX(4deg) scale(.975)'},
          {opacity:1,transform:'none'}
        ],{id:'maker-arrival',duration:660,delay,fill:'backwards',easing:'cubic-bezier(.19,.82,.22,1)'});
        arrivals.set(card,animation);
        animation.onfinish=()=>arrivals.delete(card);
      }
    });
    grid.querySelectorAll('.mk-card').forEach(card=>observer.observe(card));
  }
  if(home){
    for(const type of ['focusin','pointerdown'])grid.addEventListener(type,event=>{
      const card=event.target.closest('.mk-card');
      if(card){observer?.unobserve(card);stopArrival(card);}
    });
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',stopReveals);
  }

  function render() {
    const category = categories.querySelector('[aria-pressed="true"]').dataset.filter;
    const words = search.value.trim().toLowerCase().split(/\s+/);
    const savedOnly = savedToggle.ariaPressed === 'true';
    const validPrice = maximum.validity.valid;
    const priceError = document.getElementById('priceError');
    priceError.hidden = validPrice;
    priceError.textContent = validPrice ? '' : 'Enter a whole amount of ₹0 or more.';
    maximum.setAttribute('aria-invalid', String(!validPrice));
    document.getElementById('showMakers').disabled = !validPrice;
    if (!validPrice) return;
    updateSavedCount();
    const results = makers.filter(maker => {
      if(domain.value && !maker.taxonomy.groups.includes(domain.value))return false;
      if(profession.value && !maker.taxonomy.tags.includes(profession.value))return false;
      if (savedOnly && !saved.has(maker.id)) return false;
      if (verified.checked && !maker.verified) return false;
      if (maximum.value && (!maker.priceRange || maker.priceRange.min > maximum.valueAsNumber)) return false;
      if (category !== 'all' && !maker.groups.includes(category)) return false;
      return words.every(word => maker.keywords.includes(word));
    });
    if (sort.value === 'price') results.sort((first, second) =>
      (first.priceRange?.min ?? Infinity) - (second.priceRange?.min ?? Infinity));
    if (sort.value === 'rating') results.sort((first, second) => Number(second.rating || 0) - Number(first.rating || 0));
    if (sort.value === 'name') results.sort((first, second) => first.name.localeCompare(second.name));
    const count = [verified.checked, maximum.value, sort.value,domain.value,profession.value].filter(Boolean).length;
    const badge = document.getElementById('filterCount');
    badge.hidden = !count;
    badge.textContent = count;
    const label = results.length === 1 ? '1 maker' : results.length + ' makers';
    document.getElementById('showMakers').textContent = 'Show ' + label;
    const status = document.getElementById('makerCount');
    status.textContent = [label,domain.value&&domain.selectedOptions[0].text,profession.value].filter(Boolean).join(' · ');
    if(domain.value||profession.value){
      const area=domains.find(d=>d.id===domain.value||d.roles.includes(profession.value));
      if(area){
        const badge=new Image();
        badge.src='/assets/icons/skills/'+area.id+'.svg';
        badge.alt='';
        status.prepend(badge);
      }
      const reset=document.createElement('button');
      reset.type='button';reset.textContent='Clear skill ×';
      reset.onclick=()=>{domain.value='';setProfessions('');render();};
      status.append(reset);
    }
    status.classList.toggle('mk-sr', !count && !search.value && !savedOnly && category === 'all');
    let reason = 'Try a different skill or remove a filter.';
    if (savedOnly && !saved.size) reason = 'Use the heart on a portfolio to save it on this device.';
    if (verified.checked && !verifiedCount) reason = 'There are no verified sellers in this directory yet.';
    if(home)stopReveals();
    grid.innerHTML = results.length ? results.map(card).join('') :
      `<div class="mk-empty"><h2>No matching makers</h2><p>${reason}</p><button class="mk-open" id="clearMakers">Show all makers</button></div>`;
    if(!results.length && domain.value && !makers.some(m=>m.taxonomy.groups.includes(domain.value))){
      const area=domains.find(d=>d.id===domain.value);
      grid.querySelector('.mk-empty h2').textContent='No makers yet in '+area.label;
      grid.querySelector('.mk-empty p').textContent='Explore other skills or check back for new portfolios.';
      const link=document.createElement('a');
      link.href='index.html#exploreSkills';
      link.textContent='Explore all skills →';
      grid.querySelector('.mk-empty').append(link);
    }
    if(!results.length && (domain.value==='mentors'||/mentor|tutor/i.test(profession.value||search.value))){
      const link=document.createElement('a');
      const subject=(profession.value||search.value).replace(/\b(mentor|tutor)\b/gi,'').trim();
      const found=subject&&window.campusCircleData.mentors.find(m=>m.subject.toLowerCase()===subject.toLowerCase());
      link.href='mentor-booking.html'+(found?'?q='+encodeURIComponent(found.subject):'');
      link.textContent=found?'Browse '+found.subject+' mentors →':'Browse mentors →';
      grid.querySelector('.mk-empty').append(link);
    }
    if (!dialog.open) {
      grid.querySelectorAll('[data-maker]').forEach(card => {
        const selected = makers.find(maker => maker.id === card.dataset.maker);
        const match = search.value.trim() && selected.gallery.findIndex(work =>
          words.every(word => work.title?.toLowerCase().includes(word)));
        if (Number.isInteger(match) && match >= 0) changeWork(card.querySelector('.mk-gallery'), match - selected.cover);
      });
    }
    if(home)grid.querySelectorAll('.mk-art').forEach((image,index)=>{
      if(index<3)image.loading='eager';
      if(index===0)image.fetchPriority='high';
    });
    const feature = document.getElementById('makerSpotlight');
    if(feature)feature.hidden = !status.classList.contains('mk-sr') || !feature.childElementCount;
    const values = {
      saved: savedOnly ? '1' : '', search: search.value.trim(), discipline: category === 'all' ? '' : category,
      domain:domain.value,profession:profession.value,sort: sort.value, verified: verified.checked ? '1' : '', max: maximum.value
    };
    for (const [key, value] of Object.entries(values)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    updateUrl();
  }

  function selectCategory(button) {
    compact.value = button.dataset.filter;
    for (const option of categories.children) option.setAttribute('aria-pressed', String(option === button));
    categories.scrollLeft = button.offsetLeft - (categories.clientWidth - button.offsetWidth) / 2;
  }

  function clearFilters() {
    domain.value='';
    setProfessions('');
    maximum.value = '';
    verified.checked = false;
    sort.value = '';
  }

  function showAllMakers() {
    savedToggle.ariaPressed = 'false';
    clearFilters();
    selectCategory(categories.firstElementChild);
    search.value = '';
    render();
  }

  if(home)document.querySelector('.cf-cover a[href="#homeMakers"]')?.addEventListener('click',event=>{
    if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
    if(grid.querySelectorAll('.mk-card').length < makers.length)showAllMakers();
    revealMakers(true);
  });

  function closeFilters() {
    if (!maximum.validity.valid) {
      maximum.value = params.get('max') || '';
      render();
    }
    filters.close();
    filterToggle.focus({preventScroll: true});
  }

  filterToggle.onclick = () => {
    const bounds = filterToggle.getBoundingClientRect();
    filters.style.setProperty('--filter-right', Math.max(12, innerWidth - bounds.right) + 'px');
    filters.style.setProperty('--filter-top', Math.max(10, Math.min(bounds.bottom + 8, innerHeight - 430)) + 'px');
    filters.showModal();
    filters.dispatchEvent(new Event('cf:panel-open', {bubbles:true}));
  };
  filters.oncancel = event => {
    event.preventDefault();
    closeFilters();
  };
  filters.onclick = event => {
    if (event.target === filters) closeFilters();
  };
  document.getElementById('closeFilters').onclick = closeFilters;
  savedToggle.onclick = () => {
    savedToggle.ariaPressed = String(savedToggle.ariaPressed !== 'true');
    render();
  };

  categories.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    selectCategory(button);
    render();
  });
  search.addEventListener('input', render);
  filters.addEventListener('input', render);
  document.getElementById('clearFilters').onclick = () => {
    clearFilters();
    render();
  };
  document.getElementById('showMakers').onclick = closeFilters;
  function artworkLink(maker, index) {
    const target = new URL(location.pathname, location.origin);
    target.searchParams.set('maker', maker.id);
    target.searchParams.set('work', String(index + 1));
    return target.href;
  }

  async function copyArtwork(button) {
    const link = artworkLink({id: detail.dataset.maker}, Number(detail.querySelector('.mk-gallery').dataset.index));
    try {
      await navigator.clipboard.writeText(link);
      button.innerHTML = '<span aria-hidden="true">✓</span> Link copied';
      setTimeout(() => { button.innerHTML = icon('copy') + ' Copy link'; }, 1800);
    } catch {
      window.prompt('Copy this portfolio link', link);
    }
  }

  const motionAllowed = () => !matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData;
  // The native dialog owns focus and the top layer throughout both directions.
  let flight;
  function endFlight(){
    if(!flight)return;
    const {animations,copy,source,closing}=flight;
    flight=null;
    animations.forEach(animation=>animation.cancel());
    copy.remove();
    source.classList.remove('mk-origin');
    dialog.classList.remove('mk-travelling','mk-returning');
    if(closing)dialog.close();
  }

  function moveArtwork(closing){
    if(!motionAllowed() || !dialog.animate || detail.classList.contains('enlarged'))return false;
    const card=[...grid.querySelectorAll('.mk-card')].find(node=>node.dataset.maker===detail.dataset.maker);
    const source=card?.querySelector('.mk-art');
    const art=detail.querySelector('.mk-art');
    if(!source || !art || !art.naturalWidth || source.src!==art.src)return false;

    // Recover the original photo's bounds inside the scaled, cropped card.
    // A uniform scale plus an animated crop keeps portraits undistorted.
    const frame=card.querySelector('.mk-gallery').getBoundingClientRect();
    const box=source.getBoundingClientRect();
    const end=art.getBoundingClientRect();
    if(!box.width || !end.width || frame.bottom<=0 || frame.top>=innerHeight ||
       end.bottom<=0 || end.top>=innerHeight)return false;
    const fit=getComputedStyle(source).objectFit==='contain'?Math.min:Math.max;
    const scale=fit(box.width/art.naturalWidth,box.height/art.naturalHeight);
    const width=art.naturalWidth*scale, height=art.naturalHeight*scale;
    const x=box.left+(box.width-width)/2, y=box.top+(box.height-height)/2;
    const trimX=Math.max(0,(width-frame.width)*50/width);
    const trimY=Math.max(0,(height-frame.height)*50/height);
    const copy=art.cloneNode();
    copy.className='mk-shared-art';
    copy.alt='';
    copy.loading='eager';
    copy.setAttribute('aria-hidden','true');
    Object.assign(copy.style,{width:width+'px',height:height+'px',willChange:'transform,opacity'});
    dialog.classList.add('mk-travelling');
    dialog.classList.toggle('mk-returning',closing);
    dialog.append(copy);
    const frames=[
      {transform:'translate3d('+x+'px,'+y+'px,0) scale(1)',opacity:.92},
      {transform:'translate3d('+end.left+'px,'+end.top+'px,0) scale('+end.width/width+')',opacity:1}
    ];
    const timing={duration:closing?340:380,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'};
    const travel=copy.animate(closing?frames.reverse():frames,{...timing,id:'portfolio-art'});
    const panel=detail.animate(closing?[{opacity:1},{opacity:0,offset:.78},{opacity:0}]:
      [{opacity:0},{opacity:0,offset:.12},{opacity:1}],timing);
    source.classList.add('mk-origin');
    flight={copy,source,animations:[travel,panel],closing};
    travel.onfinish=()=>{if(flight?.copy===copy)endFlight();};
    return true;
  }

  function closePortfolio(){
    if(!dialog.open || flight?.closing)return;
    if(flight){
      flight.closing=true;
      dialog.classList.add('mk-returning');
      flight.animations.forEach(animation=>animation.reverse());
      return;
    }
    if(!moveArtwork(true))dialog.close();
  }
  window.addEventListener('resize',endFlight);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',endFlight);
  dialog.addEventListener('pointerdown',event=>{
    if(!flight?.closing && event.target.closest('.maker-detail'))endFlight();
  });
  detail.addEventListener('scroll',event=>{
    if(event.target.matches('.mk-spread,.maker-detail'))endFlight();
  },true);

  function showPortfolio(maker, index, restoring = false) {
    endFlight();
    const opening=!dialog.open && !restoring;
    const range = maker.priceRange;
    const related = makers.filter(other => other !== maker && other.hobbies?.some(skill => maker.hobbies?.includes(skill))).slice(0, 3);
    const ownProfile = maker.email && maker.email === KKState.kk_user_email;
    const pending = KKState.kk_bookings.some(request =>
      request.kind === 'creator' && request.requester === KKState.kk_user_email &&
      request.status === 'Requested' && (request.owner ? request.owner === maker.email :
        covers.includes(maker.id) && request.name === maker.name));
    if (!restoring && !dialog.open) history.pushState({makerOpen: true}, '', location.href);
    detail.dataset.maker = maker.id;
    detail.dataset.craft = maker.groups[0] || 'studio';
    detail.innerHTML = `
      <div class="mk-head">
        ${identity(maker, true)}
        <div class="mk-links"><button type="button" class="mk-copy" aria-live="polite">${icon('copy')} Copy link</button>${saveButton(maker)}</div>
      </div>
      <div class="mk-spread">
        <div class="mk-plate">
          ${galleryMarkup(maker, index, true)}
        ${maker.gallery.length > 1 ? `<div class="mk-thumbs">${maker.gallery.map((work, position) =>
          `<button type="button" data-position="${position}" aria-pressed="${position === index}"><img src="${escape(work.src)}" alt="${escape(work.title)}" loading="lazy" decoding="async"></button>`).join('')}</div>` : ''}
        </div>
        <div class="mk-info">
          <h3>${maker.studioBrand ? escape(maker.studioBrand) + ' · About' : 'About the maker'}</h3>
        ${maker.unwiredPreview ? '<p><span class="cf-unwired-tag">Instant Local Preview · DB Unwired</span></p>' : ''}
        <div class="mk-bio">${maker.assisted?'<strong>Includes AI-assisted work</strong><br>':''}${escape(maker.bio)}</div>
        ${maker.story ? '<details class="mk-reviews"><summary>Maker story</summary><div class="mk-bio">' + escape(maker.story) + '</div></details>' : ''}
        ${maker.works || maker.responseTime ? '<div class="mk-line">' + [maker.works && maker.works + ' works', maker.responseTime].filter(Boolean).map(escape).join(' · ') + '</div>' : ''}
        ${ratingDetails(maker)}
        ${maker.hobbies?.length ? `<div class="mk-section-label">${maker.hobbies.length > 5 ? 'Areas of Expertise' : 'Skills'}</div>` : ''}
        <div class="mk-skills">${(maker.hobbies || []).map(skill => `<span>${skillIcon(skill)}${escape(skill)}</span>`).join('')}</div>
        ${maker.services?.length ? `<div class="mk-section-label">Services Offered</div><ul class="mk-services">${maker.services.map(item => `<li>${escape(item)}</li>`).join('')}</ul>` : ''}
        ${maker.customBookings ? `<div class="mk-line mk-custom-note"><strong>Custom bookings:</strong> ${escape(maker.customBookings)}</div>` : ''}
        ${maker.instagramUrl ? `<a class="mk-line mk-instagram-link" href="${escape(maker.instagramUrl)}" target="_blank" rel="noopener noreferrer">${icon('camera')} Instagram · ${escape(maker.instagramHandle || 'Profile')} ↗</a>` : ''}
        ${maker.location ? `<div class="mk-line">${icon('map-pin')}${escape(maker.location)}</div>` : ''}
        ${maker.email ? `<a class="mk-line" href="mailto:${escape(maker.email)}">${icon('inbox')}${escape(maker.email)}</a>` : ''}
        ${related.length ? `<div class="mk-related">Similar makers ${related.map(other =>
          `<button data-related="${escape(other.id)}">${escape(other.name)}</button>`).join('')}</div>` : ''}
            ${!ownProfile && !pending && KKState.kk_current_user ? `<details class="mk-brief">
              <summary>Add project details</summary>
              <label>Brief<textarea form="mkRequest" name="brief" rows="3" maxlength="1200" placeholder="Describe the size, colours or occasion"></textarea></label>
              <label>Preferred date<input form="mkRequest" name="preferredDate" type="date"></label>
              <label>Reference photo · up to 5 MB<input form="mkRequest" name="reference" type="file" accept="image/jpeg,image/png,image/webp"></label>
            </details>` : ''}
        </div>
      </div>
        <form id="mkRequest" class="mk-book">
          ${ownProfile ? '<a class="cf-primary" href="my-profile.html">Manage my profile</a>' :
            pending ? '<a class="cf-primary" href="my-profile.html#requests">View pending request</a>' : `
            <div class="mk-pricing"><label>Your budget (₹)
              <input id="makerAmount" type="number" aria-label="Exact budget in rupees" min="${range?.min ?? 1}" ${range ? `max="${range.max}" value="${range.defaultValue}"` : ''} required>
            </label>
            ${range ? `<input type="range" id="makerBudget" aria-label="Budget slider" min="${range.min}" max="${range.max}" step="1" value="${range.defaultValue}">
              <div class="mk-limits"><span>${amount(range.min)}</span><span>${amount(range.max)}</span></div>` : ''}
            <div class="mk-tier-pill" id="makerTierReadout"></div>
            </div>
            <div class="mk-send">
            <small>${KKState.kk_current_user ? 'Track the reply in My requests. No payment is taken here.' : 'Sign in to add a brief and send your request.'}</small>
            <button class="cf-primary" type="submit">Request custom work ${icon('arrow-up-right')}</button></div>
            <div class="cf-pay-trigger-row">
              <button type="button" class="cf-pay-note-link" data-mk-pay-preview>Preview Razorpay UI</button>
              <a class="cf-pay-note-link" data-mk-pay-page href="/creator-checkout.html?maker=${encodeURIComponent(maker.id)}">Full checkout ↗</a>
            </div>`}
        </form>`;
    const stage = detail.querySelector('.mk-gallery');
    const specialty = maker.title + ' ' + (maker.hobbies || []).join(' ');
    const craft = maker.id === 'samyak' ? 'film' :
      /resin|jewel/i.test(specialty) ? 'resin' :
      /mandala|pen drawing/i.test(specialty) ? 'mandala' :
      /ceramic|pottery/i.test(specialty) ? 'clay' :
      /guitar|music/i.test(specialty) ? 'music' :
      /crochet|knit|yarn|wool/i.test(specialty) ? 'yarn' :
      /gift|packaging/i.test(specialty) ? 'gift' : detail.dataset.craft;
    if(maker.gallery.length){
      const startWorkbench=()=>import('./workbench.js').then(({decorate})=>{
        if(stage.isConnected)decorate(stage,craft);
      }).catch(()=>{});
      if(opening && motionAllowed())setTimeout(startWorkbench,410);
      else startWorkbench();
    }
    const budget = detail.querySelector('#makerAmount');
    const slider = detail.querySelector('#makerBudget');
    const date = detail.querySelector('[name=preferredDate]');
    const payPreview = detail.querySelector('[data-mk-pay-preview]');
    const payPageLink = detail.querySelector('[data-mk-pay-page]');
    const syncPayHref = () => {
      if (!payPageLink || !budget) return;
      payPageLink.href = '/creator-checkout.html?maker=' + encodeURIComponent(maker.id) + '&amount=' + encodeURIComponent(budget.value || String(range?.defaultValue || 950));
    };
    if (payPreview) {
      payPreview.onclick = async () => {
        const { openCreatorPaymentModal } = await import('./creator-payment.js');
        const fields = detail.querySelector('form')?.elements;
        openCreatorPaymentModal({
          creatorId: maker.id,
          creatorName: maker.name,
          creatorRole: maker.title,
          creatorEmail: maker.email,
          creatorAvatar: maker.image || maker.gallery?.[0]?.src,
          amount: Number(budget?.value) || range?.defaultValue || 950,
          brief: fields?.brief?.value?.trim() || '',
          preferredDate: fields?.preferredDate?.value || '',
          requestKind: 'Custom creator commission',
        });
      };
    }
    if (date) date.min = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Kolkata'}).format(new Date());
    if (budget && !range) budget.id = 'makerBudget';
    if (budget && params.get('maker') === maker.id && Number(params.get('budget')) > 0) {
      budget.value = params.get('budget');
    }
    params.set('maker', maker.id);
    params.set('work', String(index + 1));
    params.delete('budget');
    updateUrl();
    const tierEl = detail.querySelector('#makerTierReadout');
    const paintTier = (val) => {
      if (!tierEl) return;
      const numeric = Math.max(0, Number(val) || 0);
      if (!numeric) { tierEl.textContent = ''; return; }
      const minVal = Number(range?.min || 100);
      const maxVal = Number(range?.max || 1000);
      const ratio = maxVal > minVal ? (numeric - minVal) / (maxVal - minVal) : 0.5;
      const tier = ratio < 0.34 ? 'Quick Gift' : ratio < 0.72 ? 'Custom Studio Piece' : 'Signature Centerpiece';
      const deposit = Math.round(numeric * 0.5);
      tierEl.innerHTML = '<strong>' + tier + '</strong><span>50% deposit: ' + amount(deposit) + '</span>';
    };
    if (slider) {
      const paintBudget = () => {
        const portion=(slider.valueAsNumber-Number(slider.min))/(Number(slider.max)-Number(slider.min));
        slider.style.setProperty('--budget-fill', (portion*100 || 0)+'%');
        paintTier(slider.valueAsNumber);
        syncPayHref();
      };
      slider.value = budget.value;
      paintBudget();
      slider.oninput = () => { budget.value = slider.value; paintBudget(); };
      budget.oninput = () => {
        if (budget.validity.valid) { slider.value = budget.value; paintBudget(); }
      };
    } else if (budget) {
      paintTier(budget.value);
      syncPayHref();
      budget.oninput = () => { paintTier(budget.value); syncPayHref(); };
    }
    detail.querySelector('form').onsubmit = async event => {
      event.preventDefault();
      const fields = event.currentTarget.elements;
      const submit = event.currentTarget.querySelector('button');
      if (!submit || submit.disabled) return;
      submit.disabled = true;
      try {
        if (!KKState.kk_current_user) {
          params.set('budget', budget.value);
          updateUrl();
        }
        const project = {};
        if (fields.brief?.value.trim()) project.brief = fields.brief.value.trim();
        if (fields.preferredDate?.value) project.preferredDate = fields.preferredDate.value;
        const reference = fields.reference?.files[0];
        if (reference) {
          if (reference.size > 5 * 1024 * 1024 || !['image/png','image/jpeg','image/webp'].includes(reference.type)) {
            fields.reference.setCustomValidity('Choose a JPEG, PNG or WebP up to 5 MB.');
            fields.reference.reportValidity();
            fields.reference.onchange = () => fields.reference.setCustomValidity('');
            return;
          }
          project.referenceImage = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(reference);
          });
          if (!dialog.open || !submit.isConnected) return;
        }
        await KKApi.book('creator', maker.id, 'Rs ' + budget.value, project);
      } catch {
        alert('The reference could not be read. Choose the photo again.');
      } finally {
        submit.disabled = false;
      }
    };
    const art=stage.querySelector('.mk-art');
    if(art){art.loading='eager';art.decoding='async';}
    if (!dialog.open) {
      dialog.showModal();
      dialog.dispatchEvent(new Event('cf:panel-open', {bubbles:true}));
    }
    else dialog.querySelector('.maker-close').focus();
    detail.scrollTop = 0;
    if(maker.gallery.length)viewer.reset();
    else detail.classList.remove('enlarged');
    if(opening && art)moveArtwork(false);
    const selected = detail.querySelector('.mk-thumbs [aria-pressed=true]');
    if (selected) selected.parentElement.scrollLeft = selected.offsetLeft - (selected.parentElement.clientWidth - selected.offsetWidth) / 2;
  }

  // Silky compositor cross-glide for carousel prev/next & thumbnail switches.
  function changeWork(gallery, step, release=0) {
    const host = gallery.closest('[data-maker]');
    const maker = makers.find(profile => profile.id === host.dataset.maker);
    const total = maker.gallery.length;
    if (total < 2 || !step) return;
    if(host===detail && flight?.closing)return;
    if(host===detail)endFlight();
    const index = (Number(gallery.dataset.index) + step + total) % total;
    const work = maker.gallery[index];
    gallery.dataset.index = index;
    const image = gallery.querySelector('.mk-art');
    const old = image.getBoundingClientRect();
    image.getAnimations().forEach(a=>a.cancel());
    if(host===detail && !detail.classList.contains('enlarged') && motionAllowed() && image.complete && image.naturalWidth){
      const ghost = image.cloneNode();
      ghost.className='mk-previous';
      ghost.alt='';
      ghost.setAttribute('aria-hidden','true');
      const area = gallery.getBoundingClientRect();
      Object.assign(ghost.style,{position:'absolute',pointerEvents:'none',willChange:'transform,opacity',left:old.left-area.left+'px',top:old.top-area.top+'px',width:old.width+'px',height:old.height+'px'});
      gallery.querySelector('.mk-previous')?.remove();
      gallery.append(ghost);
      const shift = step > 0 ? -24 : 24;
      const fade = ghost.animate([{opacity:1,transform:'translate3d(0,0,0)'},{opacity:0,transform:'translate3d('+shift+'px,0,0)'}],{duration:240,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'});
      fade.onfinish=fade.oncancel=()=>ghost.remove();
      const enterX = step > 0 ? 28 : -28;
      image.animate([{opacity:0,transform:'translate3d('+enterX+'px,0,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],{id:'print-settle',duration:260,easing:'cubic-bezier(.22,1,.36,1)'});
    }
    image.src = work.src;
    image.alt = work.title || maker.name;
    gallery.querySelector('.mk-caption').textContent = work.title || '';
    host.querySelectorAll('[data-position]').forEach(button => {
      button.setAttribute('aria-pressed', String(Number(button.dataset.position) === index));
    });
    if (host === detail) {
      const card=[...grid.querySelectorAll('.mk-card')].find(node=>node.dataset.maker===maker.id);
      const preview=card?.querySelector('.mk-gallery');
      if(preview)changeWork(preview,index-Number(preview.dataset.index));
      gallery.querySelector('.mk-count').textContent = (index+1) + ' / ' + total;
      viewer.resetScale();
      params.set('work', String(index + 1));
      updateUrl();
      const thumb = detail.querySelector('.mk-thumbs [aria-pressed=true]');
      if (thumb) {
        const strip = thumb.parentElement;
        strip.scrollLeft = thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2;
      }
    }
  }

  const viewer = window.createArtworkViewer(detail);
  for (const host of [grid, detail]) {
    host.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.hasAttribute("data-book-profile")) return;
      if (button.classList.contains('mk-save')) {
        toggleSaved(button.closest('[data-maker]').dataset.maker);
      } else if (button.classList.contains('mk-copy')) {
        copyArtwork(button);
      } else if (button.dataset.position !== undefined) {
        const gallery = button.closest('[data-maker]').querySelector('.mk-gallery');
        changeWork(gallery, Number(button.dataset.position) - Number(gallery.dataset.index));
      } else if (button.id === 'clearMakers') {
        showAllMakers();
        search.focus();
      } else if (button.dataset.step) {
        changeWork(button.closest('.mk-gallery'), Number(button.dataset.step));
      } else if (button.dataset.related) {
        const maker = makers.find(profile => profile.id === button.dataset.related);
        showPortfolio(maker, maker.cover);
      } else if (button.classList.contains('mk-rating')) {
        if (host === grid) {
          const card = button.closest('.mk-card');
          const maker = makers.find(profile => profile.id === card.dataset.maker);
          showPortfolio(maker, Number(card.querySelector('.mk-gallery').dataset.index));
        }
        const reviews = detail.querySelector('.mk-scores');
        if (!reviews) return;
        reviews.open = true;
        reviews.querySelector('summary').focus();
        reviews.scrollIntoView({block: 'center'});
      } else if (host === grid) {
        const card = button.closest('.mk-card');
        const maker = makers.find(profile => profile.id === card.dataset.maker);
        showPortfolio(maker, Number(card.querySelector('.mk-gallery').dataset.index));
      } else if (button.matches('.mk-cover,.mk-expand')) {
        viewer.toggle();
      }
    });
    let touch;
    function settlePrint(image, offset, speed) {
      if (!motionAllowed() || !image?.animate || !offset) return;
      const bounce = speed ? Math.sign(-offset) * Math.min(8, Math.abs(speed) * 0.015) : 0;
      const frames = bounce
        ? [{transform:`translate3d(${offset}px,0,0)`},{transform:`translate3d(${bounce}px,0,0)`},{transform:'translate3d(0,0,0)'}]
        : [{transform:`translate3d(${offset}px,0,0)`},{transform:'translate3d(0,0,0)'}];
      image.animate(frames, {duration:240, easing:'cubic-bezier(0.22, 1, 0.36, 1)'});
    }
    function releaseTouch(cancelled,event){
      if(!touch)return;
      const {gallery,image,x,y,offset,v,lastTime}=touch;
      touch=null;
      const end=event.changedTouches[0];
      const dx=end?end.clientX-x:0;
      const dy=end?end.clientY-y:0;
      const speed=v*Math.exp(-Math.max(0,event.timeStamp-lastTime)/45);
      if(!cancelled && !detail.classList.contains('enlarged') &&
        Math.abs(dx)>Math.max(50,Math.abs(dy))){
        image.style.removeProperty('translate');
        changeWork(gallery,dx<0?1:-1,speed);
      }else if(offset){
        image.style.removeProperty('translate');
        settlePrint(image,offset,cancelled?0:speed);
      }
    }
    host.addEventListener('touchstart',event=>{
      if(touch)releaseTouch(true,event);
      const gallery=event.target.closest('.mk-gallery');
      if(!gallery?.querySelector('.mk-next')||event.touches.length!==1||detail.classList.contains('enlarged'))return;
      const {clientX:x,clientY:y}=event.touches[0];
      const image=gallery.querySelector('.mk-art');
      touch={gallery,image,x,y,lastTime:event.timeStamp,offset:0,v:0};
    },{passive:true});
    host.addEventListener('touchmove',event=>{
      if(!touch||host!==detail||!motionAllowed()||event.touches.length!==1)return;
      const dx=event.touches[0].clientX-touch.x;
      const dy=event.touches[0].clientY-touch.y;
      if(!touch.offset && Math.abs(dx)<Math.max(8,Math.abs(dy)*1.3))return;
      const offset=52*Math.tanh(dx/100);
      const dt=Math.max(6,event.timeStamp-touch.lastTime);
      touch.v=Math.max(-600,Math.min(600,(offset-touch.offset)*1000/dt));
      touch.lastTime=event.timeStamp;
      touch.offset=offset;
      touch.image.style.translate=offset+'px 0';
    },{passive:true});
    host.addEventListener('touchend',e=>releaseTouch(false,e),{passive:true});
    host.addEventListener('touchcancel',e=>releaseTouch(true,e),{passive:true});
  }
  dialog.addEventListener('keydown', event => {
    if (event.target.matches('input,textarea,select')) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      changeWork(detail.querySelector('.mk-gallery'), event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  dialog.querySelector('.maker-close').onclick = closePortfolio;
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (detail.classList.contains('enlarged'))viewer.reset();
    else closePortfolio();
  });
  dialog.onclick = event => {
    if (event.target === dialog) closePortfolio();
  };
  dialog.onclose = () => {
    endFlight();
    if (!params.has('maker')) return;
    if (history.state?.makerOpen) history.back();
    else {
      params.delete('maker');
      params.delete('work');
      params.delete('budget');
      updateUrl();
      if (savedToggle.ariaPressed === 'true') render();
    }
  };

  const spotlight = document.getElementById('makerSpotlight');
  const featured = makers.find(maker => maker.id === 'sanika' && maker.gallery.length >= 3);
  if (spotlight && featured) {
    spotlight.innerHTML = `<div><small>Maker spotlight</small><h2>${escape(featured.name)}</h2>
      <p>${escape(featured.note)}</p><button class="mk-open">Explore pen art ${icon('arrow-right')}</button></div>
      <img src="${escape(featured.gallery[2].src)}" alt="${escape(featured.gallery[2].title)}" loading="lazy">`;
    spotlight.querySelector('button').onclick = () => showPortfolio(featured, 2);
  }
  const picks = document.querySelector('.cf-studio-grid');
  if(picks)for (const [id, index] of [['aditi', 2], ['gauri', 1], ['pratiksha', 1]]) {
    const maker = makers.find(item => item.id === id);
    const work = maker?.gallery[index];
    if (!work) continue;
    const figure = document.createElement('figure');
    figure.innerHTML = `<img src="${escape(work.src)}" loading="lazy" alt="">
      <figcaption><strong>${escape(work.title)}</strong>
        <a href="${escape(artworkLink(maker, index))}" aria-label="View ${escape(work.title)} by ${escape(maker.name)}">By ${escape(maker.name)} ↗</a>
      </figcaption>`;
    figure.querySelector('a').onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showPortfolio(maker, index);
    };
    picks.append(figure);
  }

  function restoreLocation() {
    const returning = params.has('maker');
    url = new URL(location.href);
    params = url.searchParams;
    if (returning && !params.has('maker')) {
      if (dialog.open) closePortfolio();
      if (savedToggle.ariaPressed === 'true') render();
      return;
    }
    domain.value=params.get('domain')||'';
    if(!domain.value)domain.value='';
    setProfessions(params.get('profession')||'');
    search.value = params.get('search') || '';
    maximum.value = params.get('max') || '';
    if (!maximum.validity.valid) maximum.value = '';
    verified.checked = params.get('verified') === '1';
    savedToggle.ariaPressed = String(params.get('saved') === '1');
    sort.value = params.get('sort') || '';
    if (!sort.value) sort.value = '';
    const category = Array.from(categories.children).find(button => button.dataset.filter === params.get('discipline'));
    selectCategory(category || categories.firstElementChild);
    render();
    const selected = makers.find(maker => maker.id === params.get('maker'));
    if (selected) {
      const index = Number(params.get('work')) - 1;
      showPortfolio(selected, Number.isInteger(index) && selected.gallery[index] ? index : selected.cover, true);
    } else if (dialog.open) dialog.close();
  }
  window.addEventListener('popstate',()=>{
    // A same-page anchor must not replace the cards mid-animation.
    if(home && location.search===url.search && location.hash!==url.hash){
      url.hash=location.hash;
      return;
    }
    restoreLocation();
  });
  restoreLocation();
  if(home)revealMakers();
};
