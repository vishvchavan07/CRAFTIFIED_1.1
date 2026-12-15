'use strict';
(() => {
  const account = KKState.kk_current_user;
  const page = location.pathname.split('/').pop() || 'index.html';
  const brand = KKApi.escape(KKState.kk_branding.siteName || 'CRAFTIFIED');
  const icon = name => `<img src="/assets/icons/${name}.svg" alt="" width="20" height="20">`;
  const routes = [
    ['Marketplace', 'marketplace.html', 'store'],
    ['Makers', 'profiles.html', 'palette'],
    ['Sell', 'sell-item.html', 'plus'],
    ['Mentors', 'mentor-booking.html', 'graduation-cap'],
    ['Inbox', 'messages.html', 'inbox']
  ];
  function navLink([label, href, symbol], mobile) {
    const active = page === href || (href === 'marketplace.html' && page === 'listing.html');
    return `<a href="/${href}" class="${label === 'Sell' ? 'cf-sell' : ''}" ${active ? 'aria-current="page"' : ''}>${icon(symbol)}<span>${label === 'Sell' && !mobile ? 'Sell an item' : label}</span></a>`;
  }
  const staffView = KKState.staff && ['admin.html','admin-branding.html'].includes(page);
  const profile = staffView ? '<a href="/admin.html">Staff dashboard</a>' : `<a href="/${account ? 'my-profile' : 'login'}.html">${icon('user-round')}${account ? 'My profile' : 'Log in'}</a>`;
  const customLogo = KKState.kk_branding.logoUrl;
  const logo = customLogo ? `<img class="cf-custom-logo" src="${KKApi.escape(customLogo)}" alt="">` : `
    <svg class="cf-mark" viewBox="80 80 282 274" aria-hidden="true" fill="currentColor">
      <path class="cf-wing-back" d="M89 154L171 177L199 250L188 262Z"/>
      <path d="M105 336L181 267L185 268L165 317Z M175 310L195 260L291 223L295 227L274 266Z M274 186L305 160L308 192L296 223Z M306 160L354 175L312 187Z"/>
      <path class="cf-wing-front" d="M149 98L246 157L290 221L208 248Z"/>
    </svg>`;
  const lettering = brand === 'CRAFTIFIED'
    ? '<span class="cf-lettering" aria-hidden="true">CRAFTIFIED</span>'
    : `<span class="cf-custom-name">${brand}</span>`;
  const brandLink = `<span class="cf-brand-group">
    <button type="button" data-cf-pet aria-label="CRAFTIFIED pet">${logo}</button>
    <a class="cf-brand" href="/index.html" aria-label="${brand} home">${lettering}</a>
  </span>`;
  document.body.insertAdjacentHTML('afterbegin', `
    <aside class="cf-side">${brandLink}<nav aria-label="Main navigation">
      ${navLink(['Home', 'index.html', 'house'], false)}
      ${[0,1,3,4,2].map(index=>navLink(routes[index],false)).join('')}
    </nav>
    <div class="cf-account">${profile}${staffView ? '' : account ? `<button data-cf-logout>${icon('log-out')}Log out</button>` : '<a href="/signup.html">Create account</a>'}
    <button data-cf-theme aria-label="Toggle dark mode"></button></div></aside>
    <header class="cf-top">${brandLink}<div><button data-cf-theme aria-label="Toggle dark mode"></button>${profile}</div></header>
    <nav class="cf-bottom" aria-label="Mobile navigation">${routes.map(r=>navLink(r,true)).join('')}</nav>`);
  if(page==='index.html')document.querySelector('.cf-top .cf-brand').setAttribute('aria-current','page');
  function theme(dark) {
    document.documentElement.dataset.cfMode = dark ? 'dark' : 'light';
    document.querySelectorAll('[data-cf-theme]').forEach(b=>{
      b.innerHTML=icon(dark ? 'sun' : 'moon')+'<span>Appearance</span>';
      b.setAttribute('aria-pressed', String(dark));
    });
  }
  theme(localStorage.getItem('cf-mode') === 'dark');
  // Hinge the paper wings along their bottom edges without delaying navigation.
  const marks = document.querySelectorAll('[data-cf-pet] .cf-mark');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const petButtons = document.querySelectorAll('[data-cf-pet]');
  let petEnabled = localStorage.getItem('cf-pet') !== 'off';
  function syncPet(enabled) {
    petEnabled = enabled;
    for (const button of petButtons) {
      button.setAttribute('aria-pressed', String(enabled));
      button.title = enabled ? 'Turn pet off' : 'Turn pet on';
    }
    if (!enabled) document.querySelectorAll('.cf-peek,.cf-ink-pet,.pet-reaction,.pet-rooftop,.pet-farewell,.pet-delivery').forEach(el => el.remove());
  }
  syncPet(petEnabled);
  petButtons.forEach(button => button.addEventListener('click', () => {
    const goodbye = petEnabled && createPet('wink');
    syncPet(!petEnabled);
    if (goodbye) {
      button.append(goodbye);
      goodbye.classList.add('pet-farewell');
    } else if (petEnabled) {
      const cover=document.querySelector('.cf-cover');
      if(cover && cover.getBoundingClientRect().bottom>0) showPet(cover);
      else react(button,'joy');
    }
    localStorage.setItem('cf-pet', petEnabled ? 'on' : 'off');
    signSection();
  }));
  window.addEventListener('storage', event => {
    if (event.key === 'cf-pet' || event.key === null) syncPet(event.newValue !== 'off');
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) syncPet(localStorage.getItem('cf-pet') !== 'off');
  });
  // One shared vector inherits the live palette. Only the panel that opened reacts.
  function showPet(parent, face) {
    if (!parent) return;
    const pet=createPet(face);
    if (!pet) return;
    parent.querySelector(':scope > .cf-peek')?.remove();
    pet.classList.add(face ? 'cf-peek' : 'cf-ink-pet');
    parent.append(pet);
  }
  function createPet(face) {
    if (!petEnabled || !motion.matches || navigator.connection?.saveData) return;
    const pet = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    pet.setAttribute('aria-hidden','true');
    pet.setAttribute('viewBox', face ? '220 212 188 140' : '220 213 188 192');
    if (face) pet.style.setProperty('--pet-' + face, 'inline');
    if(['rain','search','letter','book'].includes(face)){
      pet.style.setProperty('--pet-curious','inline');
      pet.setAttribute('viewBox','215 155 215 245');
    }
    const shape = document.createElementNS(pet.namespaceURI, 'use');
    shape.setAttribute('href', '/assets/images/ink-pet.svg#mascot');
    pet.append(shape);
    const finish = event => {
      if(event.target!==pet)return;
      if(event.type==='animationend' && pet.classList.contains('cf-ink-pet')){
        pet.classList.add('resting');
        const sleep=setTimeout(()=>pet.classList.add('dozing'),7000);
        pet.parentElement?.addEventListener('pointerenter',()=>{
          clearTimeout(sleep);
          pet.classList.remove('dozing');
        },{once:true});
      } else pet.remove();
    };
    pet.addEventListener('animationend', finish);
    pet.addEventListener('animationcancel', finish);
    return pet;
  }

  // Anchor reactions in the same stacking context as their action, even inside a modal.
  function react(anchor, face) {
    const pet = createPet(face);
    if (!pet || !anchor?.isConnected) return;
    const panel = anchor.closest('dialog[open],.kk-chatbot-modal.open') || document.body;
    if (panel.querySelector('.cf-peek')) return;
    const box = anchor.getBoundingClientRect();
    if (!box.width || box.bottom < 0 || box.top > innerHeight) return;
    document.querySelector('.pet-reaction')?.remove();
    const bounds = panel===document.body ? {top:0,left:0,right:innerWidth,bottom:innerHeight} : panel.getBoundingClientRect();
    const x = Math.max(bounds.left+3, Math.min(box.right-42,bounds.right-50));
    const y = box.top-bounds.top>44 ? box.top-40 : box.bottom+2;
    if (y+36>bounds.bottom) return;
    pet.classList.add('pet-reaction');
    if (panel!==document.body) pet.style.position='absolute';
    pet.style.top=(y-bounds.top)+'px';
    pet.style.left=(x-bounds.left)+'px';
    panel.append(pet);
    const hide=()=>pet.remove();
    window.addEventListener('scroll',hide,{once:true,capture:true,passive:true});
    setTimeout(()=>{
      window.removeEventListener('scroll',hide,true);
      hide();
    },1450);
  }
  document.addEventListener('click', e=>{
    const save=e.target.closest('.mk-save,.cf-heart');
    if (save?.getAttribute('aria-pressed')==='true') react(save,'love');
    const themeButton=e.target.closest('[data-cf-theme]');
    if (themeButton) react(themeButton,localStorage.getItem('cf-mode')==='dark'?'sleep':'joy');
  });
  document.addEventListener('focusin', e=>{
    if(e.target.matches('input[type=search]')) react(e.target,'search');
  });
  document.addEventListener('change', e=>{
    if(e.target.matches('input[type=range]')) react(e.target,'stars');
    if(e.target.matches('input[type=file]') && e.target.files.length)
      react(e.target.closest('label,.form-group,.profile-section-card') || e.target,'wink');
  });
  document.addEventListener('click',e=>{
    const books=e.target.closest('[data-category="manuals"]');
    if(books)react(books,'book');
  });
  document.addEventListener('cf:message-sent',e=>react(e.target,'letter'));
  document.addEventListener('cf:shop-arrival',e=>{
    document.querySelector('.pet-rooftop')?.remove();
    const pet=createPet('joy');
    if(!pet)return;
    pet.classList.add('pet-rooftop');
    e.target.append(pet);
  });
  document.addEventListener('cf:parcel',()=>{
    const pet=createPet('joy');
    if(!pet)return;
    pet.classList.add('pet-delivery');
    pet.setAttribute('viewBox','220 212 188 192');
    pet.style.setProperty('--pet-parcel','inline');
    document.body.append(pet);
  });
  document.addEventListener('cf:weather',e=>{
    if(e.detail==='rain')react(e.target.querySelector('select'),'rain');
  });
  let hoverTimer,lastPeek=0;
  document.addEventListener('pointerover',e=>{
    if(!petEnabled||e.pointerType!=='mouse'||!motion.matches)return;
    const card=e.target.closest('.cf-card,.mk-card');
    if(!card || card.contains(e.relatedTarget))return;
    clearTimeout(hoverTimer);
    hoverTimer=setTimeout(()=>{
      if(!card.matches(':hover')||document.querySelector('dialog[open]')||Date.now()-lastPeek<12000)return;
      lastPeek=Date.now();
      react(card.querySelector('h3,.mk-identity'),'wink');
    },1250);
  });
  document.addEventListener('cf:empty',e=>react(e.target,'curious'));
  document.addEventListener('invalid',e=>react(e.target,'curious'),true);
  showPet(document.querySelector('.cf-cover'));
  const messages=document.querySelector('#messagesArea');
  if(messages) {
    let count=messages.querySelectorAll('.msg-bubble').length;
    new MutationObserver(()=>{
      const rows=messages.querySelectorAll('.msg-bubble');
      const last=rows[rows.length-1];
      if(rows.length>count && last?.matches('.msg-theirs'))react(last,'letter');
      count=rows.length;
    }).observe(messages,{childList:true});
  }
  document.addEventListener('cf:panel-open', event => {
    const panel = event.target;
    const face = panel.matches('.cf-exhibit') ? 'stars'
      : panel.matches('#makerFilters') ? 'curious'
      : panel.matches('#makerDialog,.kk-chatbot-modal') ? 'joy' : 'wink';
    document.querySelector('.cf-cover .cf-ink-pet')?.remove();
    showPet(panel.querySelector(':scope > header') || panel, face);
  });
  function signSection() {
    if (!motion.matches) return;
    for (const mark of marks) {
      if (!mark.offsetWidth || !mark.animate) continue;
      const flap = (part, fold) => {
        part.getAnimations().forEach(animation => animation.cancel());
        part.animate(['none', fold, 'none'].map(transform => ({transform})),
          {duration:540, easing:'ease-in-out'});
      };
      flap(mark, 'translateY(-3px) rotate(-5deg)');
      flap(mark.querySelector('.cf-wing-front'), 'rotate3d(82,-27,0,62deg)');
      flap(mark.querySelector('.cf-wing-back'), 'rotate3d(11,-12,0,43deg)');
    }
  }
  if (marks.length) {
    signSection();
    window.addEventListener('pageshow', event => { if (event.persisted) signSection(); });
    window.addEventListener('hashchange', signSection);
    // Local tabs and wizard steps can change without loading a new page.
    const sections = new MutationObserver(changes => {
      if (changes.some(({target, attributeName, oldValue}) => target.getAttribute(attributeName) !== oldValue)) signSection();
    });
    document.querySelectorAll('.admin-tab,.cf-step,.cf-category,.maker-categories button,#mentorFilterBar button,[data-cf-step],.wizard-panel').forEach(el => {
      const attribute = el.matches('.wizard-panel') ? 'class' : el.matches('.cf-step,[data-cf-step]') ? 'hidden' : 'aria-pressed';
      sections.observe(el, {attributes:true, attributeOldValue:true, attributeFilter:[attribute]});
    });
  }
  let revealPending = false;
  for (const ev of ['pageswap', 'pagereveal']) {
    window.addEventListener(ev, e => {
      e.viewTransition?.ready?.catch(() => {});
      e.viewTransition?.updateCallbackDone?.catch(() => {});
      const done = e.viewTransition?.finished?.catch(() => {});
      if (ev === 'pagereveal' && done) {
        revealPending = true;
        done.finally(() => { revealPending = false; });
      }
    });
  }
  document.querySelectorAll('[data-cf-theme]').forEach(b=>b.onclick=event=>{
    const dark=localStorage.getItem('cf-mode') !== 'dark';
    localStorage.setItem('cf-mode',dark ? 'dark' : 'light');
    const apply = () => theme(localStorage.getItem('cf-mode') === 'dark');
    if (!motion.matches || window.__cfRevealPending || revealPending || !document.startViewTransition || document.readyState !== 'complete' || document.activeViewTransition || document.visibilityState !== 'visible') return apply();
    const bounds = b.getBoundingClientRect();
    const origin = (event.detail ? event.clientX : bounds.x + bounds.width/2) + 'px ' +
      (event.detail ? event.clientY : bounds.y + bounds.height/2) + 'px';
    let transition;
    try { transition = document.startViewTransition(apply); }
    catch { return apply(); }
    transition.updateCallbackDone.catch(()=>{});
    transition.finished.catch(()=>{});
    transition.ready.then(() => {
      document.documentElement.animate({clipPath:['circle(0 at '+origin+')','circle(150vmax at '+origin+')']},
        {duration:520,easing:'ease-in-out',pseudoElement:'::view-transition-new(root)'});
    }).catch(()=>{ /* An interrupted transition still applies the theme. */ });
  });
  document.querySelector('[data-cf-logout]')?.addEventListener('click',async()=>{
    if(await KKApi.post('auth/logout')) location.assign('/index.html');
  });
  if(account && !document.querySelector('[data-mobile-logout]')){
    const main=document.querySelector('body[data-page="my-profile"] main');
    if(main){const b=document.createElement('button');b.dataset.mobileLogout='';b.textContent='Log out';b.onclick=()=>document.querySelector('[data-cf-logout]').click();main.append(b);}
  }
})();
import('./atelier.js').catch(() => {});
import('./motion.js').catch(error => console.warn('Motion unavailable', error));
import('./living.js').catch(error => console.warn('Canvas unavailable', error));
