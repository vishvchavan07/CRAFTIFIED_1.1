// Global Theme & Onboarding Functions (Defined early for HTML onclicks)
window.setTheme = function(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('kk-theme', theme);
  
  // Sync all theme buttons across the page
  document.querySelectorAll('.theme-opt').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === theme);
  });
};

window.closeOnboarding = function() {
  const onboarding = document.getElementById('onboardingOverlay');
  if(!onboarding) return;
  const card = onboarding.querySelector('.onboarding-card');
  
  if(card) card.classList.add('fall-down');
  onboarding.classList.add('fade-out');
  
  localStorage.setItem('kk_onboarded', 'true');
  
  setTimeout(() => {
    onboarding.remove();
    document.body.style.overflow = 'auto';
  }, 1200); // Wait for animation to finish
};

(function () {
  function escHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  const data = window.campusCircleData || {featuredProfiles:[],extraProfiles:[],marketplace:[],mentors:[]};
  const page = document.body.dataset.page;
  
  // SHARED USER DATA STATE
  const userProfilesRaw = (() => { try { return KKState.kk_user_profiles; } catch(e){ return []; } })();
  const userListingsRaw = (() => { try { return KKState.kk_user_listings.filter(i=>i.imageApproved); } catch(e){ return []; } })();
  
  function readSellers(){
    try {
      const users = KKState.kk_users;
      return users
        .filter(u => (u.roles || []).includes('seller'))
        .map(u => {
          const detected = window.CFSkills?.classify({ title: u.bio || '', hobbies: [] })?.tags || [];
          return {
          id: u._id || 'usr_' + (u.email ? u.email.replace(/[^a-z0-9]/gi, '') : 'sel'),
          name: u.fullName || u.email.split('@')[0],
          title: u.bio ? u.bio.slice(0, 40) : 'Independent maker',
          bio: u.bio || 'Explore the portfolio and request custom work.',
          image: (u.portfolioImages && u.portfolioImages[0]) ? (typeof u.portfolioImages[0] === 'string' ? u.portfolioImages[0] : (u.portfolioImages[0].data || u.portfolioImages[0].url)) : '',
          verifiedBadge: u.reviewStatus === 'approved',
          hobbies: detected.length ? detected : ['Artist', 'Crafts', 'Custom Work'],
          rating: null,
          ratingCount: 1,
          location: u.college || 'CRAFTIFIED member',
          priceRange: { min: 50, max: 2000, defaultValue: 250 },
          email: u.email || '',
          gallery: (u.portfolioImages || []).map((img, i) => ({
            id: 'wg_' + i, disclosure: img.disclosure,
            title: 'Portfolio Piece ' + (i + 1),
            src: typeof img === 'string' ? img : (img.data || img.url || '')
          })).filter(w => w.src)
        };});
    } catch(e) { return []; }
  }
  const registeredSellers=readSellers();
  
  // Show registered sellers & active student creators at the top so their profile is instantly discoverable
  const buildProfiles=()=>[...registeredSellers.filter(u=>!userProfilesRaw.some(p=>p.email===u.email)), ...userProfilesRaw, ...data.featuredProfiles, ...data.extraProfiles];

  const allProfiles=buildProfiles();
  function avatars(){if(window.CFSkills){
    for(const profile of allProfiles){
      if(!profile.image || /(^|\/)craftified-wordmark\.png$/.test(profile.image))
        profile.image=CFSkills.avatar(profile.name);
    }
  }

  }
  avatars();
  document.addEventListener('cf:live',({detail})=>{
    if(detail.makers){
      userProfilesRaw.splice(0,userProfilesRaw.length,...KKState.kk_user_profiles);
      registeredSellers.splice(0,registeredSellers.length,...readSellers());
      allProfiles.splice(0,allProfiles.length,...buildProfiles());
      avatars();
      if(page==='home')CFSkills.tiles(allProfiles,data.mentors);
      document.dispatchEvent(new Event('cf:makers'));
    }
    if(detail.listings){
      userListingsRaw.splice(0,userListingsRaw.length,...KKState.kk_user_listings.filter(i=>i.imageApproved));
      catalogue.splice(0,catalogue.length,...userListingsRaw,...data.marketplace);
      byKey.clear();
      catalogue.forEach(item=>byKey.set(itemKey(item),item));
      document.dispatchEvent(new Event('cf:listings'));
    }
  });

  // 1. INITIALIZE THEME
  const currentTheme = localStorage.getItem('kk-theme') || 'dark-cold';
  document.documentElement.setAttribute('data-theme', currentTheme);

  // 1. DYNAMIC SIDEBAR / NAVBAR SEARCH INJECTION
  function initGlobalSearch() {
  const sideNav = document.querySelector('.cf-side nav');
  const navLinks = document.querySelector('.nav-links');
  const navMobileDropdown = document.querySelector('.nav-mobile-dropdown');
  const searchHost = sideNav || navLinks;
  if (searchHost && !document.getElementById('globalSearchBtn')) {
    const searchHtml = sideNav ? `
      <div class="global-search-widget" style="position:relative; margin-top:8px;">
        <button type="button" id="globalSearchBtn" style="width:100%; display:flex; align-items:center; gap:12px; min-height:44px; padding:10px 13px; border-radius:7px; border:1px solid rgba(255,255,255,0.18); background:transparent; color:inherit; font:inherit; font-weight:650; cursor:pointer;" aria-label="Quick search"><img src="/assets/icons/search.svg" alt="" width="20" height="20"><span>Quick search</span></button>
        <div id="globalSearchDropdown" style="position:fixed; left:calc(var(--rail) + 12px); top:80px; background:var(--surface); color:var(--ink); border:1px solid var(--border); border-radius:12px; padding:12px; width:300px; max-width:calc(100vw - 32px); display:none; flex-direction:column; gap:10px; box-shadow:var(--shadow); z-index:120;">
          <input type="text" id="globalSearchInput" placeholder="Search makers, items, mentors..." style="width:100%; box-sizing:border-box; padding:10px; border-radius:8px; border:1px solid var(--border); background:var(--bg); color:var(--ink); font-family:inherit; outline:none;">
          <button type="button" id="globalSearchSubmit" class="cf-primary" style="padding:8px;">Search</button>
        </div>
      </div>
    ` : `
      <div class="global-search-widget" style="position:relative; display:inline-flex; align-items:center; margin-left:15px;">
        <button id="globalSearchBtn" style="background:none; border:none; color:var(--text-primary); font-size:1.2rem; cursor:pointer; padding:5px; transition:color 0.2s;" aria-label="Search site">🔍</button>
        <div id="globalSearchDropdown" style="position:absolute; top:45px; right:0; background:var(--card-bg); border:1px solid var(--border); border-radius:12px; padding:12px; width:280px; display:none; flex-direction:column; gap:10px; box-shadow:var(--shadow); z-index:100;">
          <input type="text" id="globalSearchInput" placeholder="Search profiles, items, etc..." style="width:100%; padding:10px; border-radius:8px; border:1px solid var(--border); background:var(--surface); color:var(--text-primary); font-family:inherit; outline:none;">
          <button id="globalSearchSubmit" class="button btn-primary" style="padding:8px;">Search</button>
        </div>
      </div>
    `;
    searchHost.insertAdjacentHTML('beforeend', searchHtml);

    // Mobile nav search injection
    if (navMobileDropdown) {
      navMobileDropdown.insertAdjacentHTML('afterbegin', `
        <div style="padding:10px 20px; display:flex; gap:10px;">
          <input type="text" id="mobileSearchInput" placeholder="Search..." style="flex:1; padding:8px 12px; border-radius:8px; border:1px solid var(--border); background:var(--surface); color:var(--text-primary); font-family:inherit; outline:none;">
          <button id="mobileSearchSubmit" class="button btn-primary" style="padding:8px 12px;">🔍</button>
        </div>
      `);
    }

    // Logic
    const toggleBtn = document.getElementById('globalSearchBtn');
    const dropdown = document.getElementById('globalSearchDropdown');
    const gInput = document.getElementById('globalSearchInput');
    const gSubmit = document.getElementById('globalSearchSubmit');
    const mInput = document.getElementById('mobileSearchInput');
    const mSubmit = document.getElementById('mobileSearchSubmit');

    // Add a results container to the dropdown if it doesn't exist
    if (dropdown && !document.getElementById('globalSearchResults')) {
      dropdown.insertAdjacentHTML('beforeend', '<div id="globalSearchResults" style="max-height:300px; overflow-y:auto; display:flex; flex-direction:column; gap:8px;"></div>');
    }
    const gResults = document.getElementById('globalSearchResults');

    function searchMatches(query){
      const q=query.trim().toLowerCase();
      const matches=(...fields)=>fields.some(v=>String(v||'').toLowerCase().includes(q));
      return {
        matchedProfiles:allProfiles.filter(p=>matches(p.name,p.title,...(p.hobbies||[]),...(window.CFSkills?.classify(p).tags||[]))).slice(0,3),
        matchedItems:[...userListingsRaw,...data.marketplace].filter(i=>matches(i.name,i.description,i.category,i.seller)).slice(0,3),
        matchedMentors:data.mentors.filter(m=>matches(m.name,m.subject)).slice(0,2)
      };
    }
    const doLiveSearch=(query,resultsContainer)=>{
      if(query.trim().length<2){if(resultsContainer)resultsContainer.replaceChildren();return;}
      const {matchedProfiles,matchedItems,matchedMentors}=searchMatches(query);
      let html = '';
      if (matchedProfiles.length) {
        html += `<div style="font-size:0.75rem; color:var(--text-secondary); font-weight:700; margin-top:8px;">PROFILES</div>`;
        matchedProfiles.forEach(p => {
          html += `<a href="profiles.html?search=${encodeURIComponent(p.name)}" style="display:flex; align-items:center; gap:10px; text-decoration:none; color:var(--text-primary); padding:6px; border-radius:6px; background:var(--card-bg); border:1px solid var(--border);">
            <img src="${escHtml(p.image||'assets/images/craftified-icon.png')}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;">
            <div style="font-size:0.85rem;font-weight:600;">${escHtml(p.name)} <span style="font-size:0.7rem;font-weight:400;color:var(--text-secondary);display:block;">${escHtml(p.title||'User')}</span></div>
          </a>`;
        });
      }
      if (matchedItems.length) {
        html += `<div style="font-size:0.75rem; color:var(--text-secondary); font-weight:700; margin-top:8px;">MARKETPLACE</div>`;
        matchedItems.forEach(i => {
          html += `<a href="marketplace.html?q=${encodeURIComponent(i.name)}" style="display:flex; align-items:center; gap:10px; text-decoration:none; color:var(--text-primary); padding:6px; border-radius:6px; background:var(--card-bg); border:1px solid var(--border);">
            <img src="${escHtml(i.image||'')}" style="width:30px;height:30px;border-radius:6px;object-fit:cover;">
            <div style="font-size:0.85rem;font-weight:600;">${escHtml(i.name)} <span style="font-size:0.75rem;color:var(--accent);display:block;">${escHtml(i.price)}</span></div>
          </a>`;
        });
      }
      if (matchedMentors.length) {
        html += `<div style="font-size:0.75rem; color:var(--text-secondary); font-weight:700; margin-top:8px;">MENTORS</div>`;
        matchedMentors.forEach(m => {
          html += `<a href="mentor-booking.html?q=${encodeURIComponent(m.name)}" style="display:flex; align-items:center; gap:10px; text-decoration:none; color:var(--text-primary); padding:6px; border-radius:6px; background:var(--card-bg); border:1px solid var(--border);">
            <div style="font-size:0.85rem;font-weight:600;">${escHtml(m.name)} <span style="font-size:0.7rem;font-weight:400;color:var(--text-secondary);display:block;">${escHtml(m.subject)}</span></div>
          </a>`;
        });
      }

      if (!html) html = `<div style="padding:10px; text-align:center; color:var(--text-secondary); font-size:0.85rem;">No results found for "${escHtml(query)}"</div>`;
      if (resultsContainer) resultsContainer.innerHTML = html;
    };

    let debounceTimer;
    gInput?.addEventListener('input', (e) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => doLiveSearch(e.target.value.trim(), gResults), 200);
    });

    const handleSearch = (query) => {
      if (!query) return;
      const {matchedProfiles,matchedItems,matchedMentors}=searchMatches(query);
      const exact=value=>String(value||'').toLowerCase()===query.toLowerCase();
      let page='marketplace.html?q=';
      if(matchedMentors.some(m=>exact(m.name)||exact(m.subject)) || (matchedMentors.length&&!matchedItems.length&&!matchedProfiles.length))page='mentor-booking.html?q=';
      else if(matchedProfiles.some(p=>exact(p.name)) || (matchedProfiles.length&&!matchedItems.length))page='profiles.html?search=';
      location.assign(page+encodeURIComponent(query));
    };

    if (toggleBtn) {
      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isVis = dropdown.style.display === 'flex';
        dropdown.style.display = isVis ? 'none' : 'flex';
        if (!isVis) {
          gInput.focus();
          if (gInput.value) doLiveSearch(gInput.value.trim(), gResults);
        }
      });
      document.addEventListener('click', (e) => {
        if (!dropdown.contains(e.target) && e.target !== toggleBtn) dropdown.style.display = 'none';
      });
    }
    gInput?.addEventListener('keypress', (e) => { if (e.key === 'Enter') handleSearch(gInput.value.trim()); });
    gSubmit?.addEventListener('click', () => handleSearch(gInput.value.trim()));
    mInput?.addEventListener('keypress', (e) => { if (e.key === 'Enter') handleSearch(mInput.value.trim()); });
    mSubmit?.addEventListener('click', () => handleSearch(mInput.value.trim()));
  }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGlobalSearch);
  else initGlobalSearch();

  // 1.5 DYNAMIC NAVBAR AUTH STATE
  // 2. REUSABLE UI HELPERS
  function renderStars(rating) {
    const r = parseFloat(rating) || 5;
    let html = '';
    for (let i = 1; i <= 5; i++) {
       if (i <= Math.floor(r)) html += '<span class="star" style="color:#F5A623 !important;">★</span>';
       else if (i - 0.5 <= r) html += '<span class="star-half" style="color:#F5A623 !important;">★</span>';
       else html += '<span class="star-empty" style="color:#ccc !important;">☆</span>';
    }
    return `<div class="star-rating-rendered" style="display:inline-flex; gap:2px;">${html}</div>`;
  }

  function mentorCard(mentor, index) {
    return `
      <article class="mentor-card" data-mentor-id="${index}">
        <div>
          <div class="mentor-identity">
            <img loading="lazy" decoding="async" src="${escHtml(mentor.image || CFSkills.avatar(mentor.name))}" width="64" height="64" alt="">
            <div>
              <h3 style="margin:0; font-size:18px;">${escHtml(mentor.name)}</h3>
              <p style="margin:2px 0 0; font-size:14px; color:var(--accent); font-weight:700;">${escHtml(mentor.subject)}</p>
              <p style="margin:0; font-size:12px; opacity:0.6;">${escHtml(mentor.mode)}</p>
            </div>
          </div>
          <div style="background:var(--tag-bg); padding:12px; border-radius:14px; margin-bottom:16px;">
            <p style="margin:0; font-size:14px; opacity:0.9; line-height:1.5;">${escHtml(mentor.description)}</p>
          </div>
          <div class="mentor-rate">
            <div style="display:flex; flex-direction:column; gap:4px;">
              ${renderStars(mentor.rating)}
              <span style="font-size:12px; opacity:0.6;">${mentor.rating} Rating</span>
            </div>
            <div style="text-align:right;">
              <div style="font-weight:800; font-size:1.1rem; color:var(--text-primary);">${escHtml(mentor.price.replace(/^Rs\.?\s*/, '₹'))}</div>
              <small style="opacity:0.6; font-size:11px;">${escHtml(mentor.freeOption)}</small>
            </div>
          </div>
        </div>
        <button class="button btn-primary" data-book-mentor="${index}" style="width:100%; font-weight:700;">Book Session</button>
      </article>
    `;
  }

  function listingUrl(item) {
    return 'listing.html?id=' + encodeURIComponent(item.id || item.name);
  }

  const categoryLabels = {
    art: 'Art & craft', electronics: 'Electronics', home: 'Home', clothing: 'Clothing',
    formals: 'Formals', manuals: 'Books', lab: 'Lab gear', fest: 'Fest wear', other: 'Other'
  };

  function prices(item, offers = [item.price, item.alternate]) {
    return offers.filter(Boolean).map(offer => {
      const label = offer.replace(/Rs\.?\s*/gi, '₹')
        .replace(/^Buy at /i, '').replace(/^Rent at /i, 'Rent ')
        .replace(/ per (day|week|month)/i, '/$1');
      return `<span>${escHtml(label)}</span>`;
    }).join('');
  }

  // Store only listing keys and explicit search bookmarks, scoped like saved makers.
  const collectionKey='cf-shelf:'+(KKState.kk_current_user?._id || 'guest');
  function readShelf(storage, suffix){
    try {
      const list=JSON.parse(window[storage].getItem(collectionKey+suffix));
      if(Array.isArray(list)) return list.filter(value=>typeof value==='string');
    } catch { /* Private browsing may disable storage. */ }
    return [];
  }
  function writeShelf(storage, suffix, values){
    try { window[storage].setItem(collectionKey+suffix, JSON.stringify(values));return true; }
    catch { return false; }
  }
  const savedItems=new Set(readShelf('localStorage',':saved'));
  const recent=readShelf('sessionStorage',':recent');
  const searches=new Set(readShelf('localStorage',':searches'));
  const itemKey=item=>String(item.id || item.name);
  const heart=item=>`<button type="button" class="cf-heart" aria-label="Save ${escHtml(item.name)} on this device" data-key="${escHtml(itemKey(item))}" aria-pressed="${savedItems.has(itemKey(item))}">
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path stroke="currentColor" stroke-width="1.8" d="M12 21C9 18 2 14 2 8a5.3 5.3 0 0 1 10-2 5.3 5.3 0 0 1 10 2c0 6-7 10-10 13Z"/></svg></button>`;
  function marketplaceCard(item, offers) {
    const meta = [item.condition, item.location || item.college, item.negotiable && 'Negotiable'].filter(Boolean);
    if (item.isBoosted) meta.push('Featured');
    return `<article class="cf-card"><a href="${escHtml(listingUrl(item))}">
      <img src="${escHtml(item.image)}" loading="lazy" alt="${escHtml(item.name)}">
      <div class="cf-copy"><h3>${escHtml(item.name)}</h3>${item.disclosure==='assisted'?'<small>AI-assisted imagery</small>':''}<div class="cf-price">${prices(item, offers)}</div>
      <p class="cf-meta">${escHtml(meta.join(' · '))}</p></div></a>${heart(item)}</article>`;
  }

  // Global chat launcher
  window.startChat = async function(listingId, sellerEmail) {
    const decListingId = decodeURIComponent(listingId || '');
    const decSellerEmail = decodeURIComponent(sellerEmail || '');
    const buyerEmail = KKState.kk_user_email;
    if (!buyerEmail) {
      window.location.href = 'login.html?redirect=' + encodeURIComponent(window.location.href);
      return;
    }
    if (buyerEmail.toLowerCase() === decSellerEmail.toLowerCase()) {
      alert("You cannot start a transaction chat with yourself.");
      return;
    }
    const thread=await KKApi.post('chat/open',{listingId:decListingId});
    if(thread) location.assign('chat.html?t='+thread.id);
  };


  // 3. PAGE SPECIFIC LOGIC
  const catalogue = [...userListingsRaw, ...data.marketplace];
  const savedShelf=document.createElement('details');
  savedShelf.className='cf-shelf';
  const shelfNote=document.createElement('p');
  shelfNote.className='cf-shelf-note';
  shelfNote.setAttribute('role','status');
  function shelfMessage(text){
    shelfNote.textContent=text;
    clearTimeout(shelfMessage.timer);
    shelfMessage.timer=setTimeout(()=>shelfNote.textContent='',2200);
  }
  const byKey=new Map(catalogue.map(item=>[itemKey(item),item]));
  const findItems=keys=>Array.from(keys,key=>byKey.get(key)).filter(Boolean);
  function renderShelf(){
    const saved=findItems([...savedItems].reverse()), seen=findItems(recent);
    const row=(heading,items)=>items.length?`<h3>${heading}</h3><div class="cf-filmstrip">${items.map(i=>marketplaceCard(i)).join('')}</div>`:'';
    savedShelf.innerHTML=`<summary>Saved items (${saved.length}) &amp; recent views</summary>
      ${row('Saved on this device',saved)}
      ${saved.length?'':'<p>Tap the heart on an item to save it here.</p>'}
      ${row('Recently viewed in this tab',seen)}`;
    if(seen.length){
      const clear=document.createElement('button');
      clear.textContent='Clear recent views';
      clear.onclick=()=>{recent.length=0;writeShelf('sessionStorage',':recent',[]);renderShelf();savedShelf.querySelector('summary').focus();};
      savedShelf.append(clear);
    }
    if(searches.size){
      const heading=document.createElement('h3');
      heading.textContent='Saved searches';
      savedShelf.append(heading);
      for(const query of searches){
        const link=document.createElement('a');
        link.href='marketplace.html?'+new URLSearchParams(query);
        link.textContent=[...new URLSearchParams(query)].map(([k,v])=>k+' · '+v).join(' / ');
        savedShelf.append(link);
      }
    }
  }
  if(['home','marketplace','listing','my-profile'].includes(page)) {
    document.body.append(shelfNote);
    // Back/forward restores a snapshot, and another tab may have changed the shelf.
    function refreshShelf(){
      savedItems.clear();
      readShelf('localStorage',':saved').forEach(key=>savedItems.add(key));
      recent.splice(0,recent.length,...readShelf('sessionStorage',':recent'));
      searches.clear();
      readShelf('localStorage',':searches').forEach(key=>searches.add(key));
      document.querySelectorAll('.cf-heart').forEach(el=>el.setAttribute('aria-pressed',String(savedItems.has(el.dataset.key))));
      if(savedShelf.isConnected)renderShelf();
      document.dispatchEvent(new Event('cf:shelf-refresh'));
    }
    window.addEventListener('pageshow',e=>{if(e.persisted)refreshShelf();});
    window.addEventListener('storage',e=>{if(!e.key || e.key.startsWith(collectionKey+':'))refreshShelf();});
    document.addEventListener('click',e=>{
      const button=e.target.closest('.cf-heart');
      if(!button)return;
      const key=button.dataset.key;
      const add=!savedItems.has(key);
      const next=new Set(savedItems);
      if(add)next.add(key);else next.delete(key);
      if(!writeShelf('localStorage',':saved',[...next]))return shelfMessage('Device storage is unavailable.');
      if(add)savedItems.add(key);else savedItems.delete(key);
      document.querySelectorAll('.cf-heart').forEach(el=>{
        if(el.dataset.key===key)el.setAttribute('aria-pressed',String(add));
      });
      const inside=savedShelf.contains(button);
      if(savedShelf.isConnected)renderShelf();
      if(inside)savedShelf.querySelector('summary').focus({preventScroll:true});
      shelfMessage(add?'Saved on this device':'Removed from saved items');
    });
    if(page==='marketplace' || (page==='my-profile' && KKState.kk_current_user)){
      document.querySelector(page==='marketplace'?'#mktResultsBar':'#requests')?.before(savedShelf);
      renderShelf();
    }
  }
  if (page === 'home') {
    CFSkills.tiles(allProfiles,data.mentors);

    if(KKState.kk_current_user?.name) {
      const greeting=document.createElement('p');
      greeting.className='returning-shopper';
      greeting.textContent='Welcome back, '+KKState.kk_current_user.name.split(' ')[0];
      document.getElementById('homeMakers').before(greeting);
    }
    function homeItems(){
    const newest = [...catalogue].sort((a,b)=>(Date.parse(b.listedAt)||0)-(Date.parse(a.listedAt)||0));
    const featured = new Set((KKState.kk_boosts||[]).filter(b=>Date.parse(b.expiresAt)>Date.now()).map(b=>String(b.listingId)));
    const promoted = newest.filter(item=>featured.has(String(item.id))||featured.has(String(item.name)));
    document.getElementById('homeListings').innerHTML = newest.slice(0,4).map(item => marketplaceCard(item)).join('');
    document.getElementById('promoted').hidden=!promoted.length;
    if(promoted.length){
      document.getElementById('promotedListings').innerHTML=promoted.slice(0,4).map(item => marketplaceCard(item)).join('');
    }
    }
    homeItems();
    document.addEventListener('cf:listings',homeItems);
    window.initMakerDirectory(allProfiles,registeredSellers);
  }

  if (page === 'listing') {
    const query=new URLSearchParams(location.search);
    const key=query.get('id')||query.get('item');
    let previous=null;
    try{previous=document.referrer?new URL(document.referrer):null;}catch{}
    if (previous && previous.origin === location.origin && previous.pathname === '/marketplace.html') {
      const back = document.querySelector('.cf-main > .cf-more');
      back.href = previous.href;
      back.textContent = '← Back to results';
    }
    const numericIdx=/^\d+$/.test(key||'')?Number(key)-1:-1;
    const item=catalogue.find(i=>(i.id || i.name)===key) || (numericIdx>=0 && numericIdx<catalogue.length ? catalogue[numericIdx] : null);
    const detail=document.getElementById('listingDetail');
    if(item){
      writeShelf('sessionStorage',':recent',[key,...recent.filter(id=>id!==key)].slice(0,10));
      document.title=item.name+' · CRAFTIFIED';
      const seller=KKState.kk_users.find(u=>u.email===item.sellerContact);
      const facts = [
        ['Condition', item.condition],
        [item.category === 'manuals' ? 'Level' : 'Size', item.size],
        ['Location', item.location || item.college],
        ['Price terms', item.negotiable && 'Negotiable']
      ].filter(([, value]) => value && value !== 'NA');
      detail.innerHTML=`<div class="cf-detail"><figure>${heart(item)}<img src="${escHtml(item.image)}" alt="${escHtml(item.name)}">
      ${item.alternateImage ? '<img loading="lazy" src="'+escHtml(item.alternateImage)+'" alt="Second view">' : ''}</figure>
      <section><p>${escHtml(categoryLabels[item.category] || item.category)}</p><h1>${escHtml(item.name)}</h1>${item.unwiredPreview ? '<p><span class="cf-unwired-tag">Instant Preview · Unwired DB</span></p>' : ''}${item.disclosure==='assisted'?'<small>AI-assisted imagery</small>':''}<p class="cf-price">${prices(item)}</p>
      <dl class="cf-item-facts">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${escHtml(value)}</dd></div>`).join('')}</dl>
      <p>${escHtml(item.description)}</p><h2>Seller</h2><p>${escHtml(item.seller)} ${seller?.verifiedBadge ? ' · Approved seller' : ''}</p>
      <button class="cf-primary cf-contact" data-contact-listing="${escHtml(item.id || item.name)}" data-contact-seller="${escHtml(item.sellerContact || '')}" data-student="${!!item.isUserListing}">${item.isUserListing ? 'Message seller' : 'Request availability'}</button>
      <p><a href="emergency-contacts.html">Meet in a public place · Safety centre →</a></p></section></div>`;
      const related=catalogue.filter(i=>i!==item && i.category===item.category).slice(0,4);
      if(related.length)detail.insertAdjacentHTML('beforeend','<h2>Related listings</h2><div class="cf-grid">'+related.map(item => marketplaceCard(item)).join('')+'</div>');
    }
  }

  if (page === "profiles") {
    window.initMakerDirectory(allProfiles, registeredSellers);
  }

  if (page === "mentors") {
    const grid = document.getElementById("mentorCards");
    const subjectPills = document.querySelectorAll('.filter-pill');
    const freeToggle = document.getElementById('freeToggle');

    const search=document.getElementById('mentorSearch');
    search.value=new URLSearchParams(location.search).get('q')||'';
    const clear=document.getElementById('resetMentors');
    clear.onclick=()=>{
      search.value='';
      freeToggle.checked=false;
      subjectPills.forEach(p=>p.classList.toggle('active',p.dataset.filter==='all'));
      filterMentors();
      search.focus();
    };
    const filterMentors = () => {
      const activeFilter = document.querySelector('.filter-pill.active')?.dataset.filter || 'all';
      const freeOnly = freeToggle?.checked || false;
      subjectPills.forEach(pill => pill.setAttribute('aria-pressed', String(pill.classList.contains('active'))));
      const list = data.mentors.filter(m => (m.name+' '+m.subject).toLowerCase().includes(search.value.trim().toLowerCase()) && (activeFilter === 'all' || m.subject === activeFilter) && (freeOnly ? /free/i.test(m.freeOption+' '+m.price) : true));
      clear.hidden=!search.value && !freeOnly && activeFilter==='all';
      document.getElementById('mentorCount').textContent=list.length+' '+(list.length===1?'mentor':'mentors');
      grid.innerHTML = list.length ? list.map((m, i) => mentorCard(m, data.mentors.indexOf(m))).join("") : `<p style="text-align:center; padding:3rem;">No mentors found.</p>`;
    };

    subjectPills.forEach(p => p.addEventListener('click', () => {
      subjectPills.forEach(x => x.classList.remove('active'));
      p.classList.add('active');
      filterMentors();
    }));
    search.addEventListener('input',filterMentors);
    if(freeToggle) freeToggle.addEventListener('change', filterMentors);
    if(grid) filterMentors();
  }

  if (page === "marketplace") {
    const grid        = document.getElementById("marketplaceCards");
    const catPills    = document.querySelectorAll('.mkt-pill');
    const buyToggle   = document.getElementById('buyToggle');
    const rentToggle  = document.getElementById('rentToggle');
    const sortSelect  = document.getElementById('sortSelect');
    const searchInput = document.getElementById('mktSearchInput');
    const conditionFilter = document.getElementById('conditionFilter');
    const collegeFilter = document.getElementById('mktCollegeFilter');
    const priceMin    = document.getElementById('mktPriceMin');
    const priceMax    = document.getElementById('mktPriceMax');
    const resetBtn    = document.getElementById('mktResetBtn');
    const resultsBar  = document.getElementById('mktResultsBar');
    const ALL_LISTINGS = [...data.marketplace, ...userListingsRaw];

    const bookmark=document.createElement('button');
    bookmark.type='button';
    bookmark.className='cf-bookmark';
    savedShelf.before(bookmark);
    let activeSearch='';
    function refreshBookmark(){
      bookmark.hidden=!activeSearch;
      bookmark.textContent=searches.has(activeSearch)?'Remove saved search':'Save search';
    }
    document.addEventListener('cf:shelf-refresh',refreshBookmark);
    bookmark.onclick=()=>{
      const next=new Set(searches);
      if(next.has(activeSearch))next.delete(activeSearch);else next.add(activeSearch);
      if(!writeShelf('localStorage',':searches',[...next]))return shelfMessage('Device storage is unavailable.');
      if(searches.has(activeSearch)) searches.delete(activeSearch);else searches.add(activeSearch);
      refreshBookmark();
      renderShelf();
    };

    // Read active boosts
    const getBoostedIds = () => new Set((KKState.kk_boosts||[]).filter(b => new Date(b.expiresAt) > new Date()).map(b => String(b.listingId)));
    let boostedIds = getBoostedIds();

    ALL_LISTINGS.forEach(item => {
      item.isBoosted = boostedIds.has(String(item.id)) || boostedIds.has(String(item.name));
    });

    function offerPrice(label) {
      return Number(label.replace(/,/g, '').match(/\d+(?:\.\d+)?/)?.[0]);
    }

    // ── Main filter/search function ────────────────
    let _debounceTimer = null;
    const filterMarket = (instant) => {
      clearTimeout(_debounceTimer);
      const run = () => {
        const activeCat = document.querySelector('.mkt-pill.active')?.dataset.category || 'all';
        document.querySelectorAll('[data-example-category]').forEach(example => {
          example.hidden = activeCat !== 'all' && activeCat !== example.dataset.exampleCategory;
        });
        catPills.forEach(pill => pill.setAttribute('aria-pressed', String(pill.dataset.category === activeCat)));
        const sortBy    = sortSelect?.value || 'newest';
        const query     = (searchInput?.value || '').toLowerCase().trim();
        const college   = (collegeFilter?.value || '').toLowerCase().trim();
        const minP      = priceMin?.value ? Number(priceMin.value) : null;
        const maxP      = priceMax?.value ? Number(priceMax.value) : null;

        const condition = conditionFilter.value;
        const url = new URL(location.href);
        url.searchParams.delete('college');
        const filters = {
          q: searchInput.value.trim(),
          location: collegeFilter.value.trim(),
          category: activeCat === 'all' ? '' : activeCat,
          mode: buyToggle.checked === rentToggle.checked ? '' : buyToggle.checked ? 'buy' : 'rent',
          min: priceMin.value,
          max: priceMax.value,
          condition,
          sort: sortBy === 'newest' ? '' : sortBy
        };
        for (const [key, value] of Object.entries(filters)) {
          if (value) url.searchParams.set(key, value);
          else url.searchParams.delete(key);
        }
        if (url.href !== location.href) history.replaceState(history.state, '', url);
        activeSearch=new URLSearchParams(Object.entries(filters).filter(([,v])=>v)).toString();
        refreshBookmark();
        resetBtn.hidden = !Object.values(filters).some(Boolean);

        let list = [...ALL_LISTINGS];
        if (condition) list = list.filter(item=>item.condition === condition);

        // Category filter
        if (activeCat !== 'all') list = list.filter(m => m.category === activeCat);

        const matchingOffers = new Map();
        list = list.filter(item => {
          const offers = [item.price, item.alternate].filter(Boolean).filter(label => {
            const enabled = /rent/i.test(label) ? rentToggle.checked : buyToggle.checked;
            const price = offerPrice(label);
            return enabled && Number.isFinite(price) &&
              (minP === null || price >= minP) && (maxP === null || price <= maxP);
          });
          matchingOffers.set(item, offers);
          return offers.length > 0;
        });
        const matchingPrices = item => matchingOffers.get(item).map(offerPrice);

        // Text search — name, description, category, seller, size, sellerYear
        if (query) {
          list = list.filter(m => {
            const haystack = [m.name, m.description, m.category, categoryLabels[m.category], m.seller, m.sellerYear, m.size]
              .join(' ').toLowerCase();
            return haystack.includes(query);
          });
        }

        // College filter
        if (college) {
          list = list.filter(m => {
            const sellerInfo = [m.location, m.college].filter(Boolean).join(' ').toLowerCase();
            return sellerInfo.includes(college);
          });
        }

        // Sort
        list.sort((a, b) => {
          // 1. Boosted items always float to the top
          if (a.isBoosted && !b.isBoosted) return -1;
          if (!a.isBoosted && b.isBoosted) return 1;
          
          // 2. Then apply the user's selected sort
          if (sortBy === 'low') return Math.min(...matchingPrices(a)) - Math.min(...matchingPrices(b));
          if (sortBy === 'high') return Math.max(...matchingPrices(b)) - Math.max(...matchingPrices(a));
          return (Date.parse(b.listedAt)||0)-(Date.parse(a.listedAt)||0);
        });

        // Render
        if (grid) {
          const animateGrid=matchMedia('(prefers-reduced-motion:no-preference)').matches && !navigator.connection?.saveData;
          const before=new Map();
          if(animateGrid)for(const link of grid.querySelectorAll('.cf-card a')){
            const box=link.getBoundingClientRect();
            if(box.bottom>0 && box.top<innerHeight)before.set(link.href,box);
          }
          grid.innerHTML = list.length
            ? list.map(item => marketplaceCard(item, matchingOffers.get(item))).join('')
            : `<div class="cf-empty">
                <p>${activeCat !== 'all' && !ALL_LISTINGS.some(item => item.category === activeCat)
                  ? 'No listings in ' + escHtml(categoryLabels[activeCat]) + ' yet.'
                  : 'No listings match these filters.'}</p>
                <a class="cf-more" href="marketplace.html">Browse all items</a>
              </div>`;
          if(before.size)for(const link of grid.querySelectorAll('.cf-card a')){
            const old=before.get(link.href);
            if(!old || !link.animate)continue;
            const box=link.getBoundingClientRect();
            if(box.top<innerHeight && box.bottom>0)link.parentNode.animate(
              [{translate:(old.x-box.x)+'px '+(old.y-box.y)+'px'},{translate:'0 0'}],
              {duration:310,easing:'cubic-bezier(.2,.75,.25,1)'});
          }
        }

        if(!list.length)grid?.querySelector('.cf-empty')?.dispatchEvent(new Event('cf:empty',{bubbles:true}));
        // Results bar
        if (resultsBar) {
          const total = ALL_LISTINGS.length;
          const found = list.length;
          resultsBar.innerHTML = found === total
            ? `<span class="mkt-results-count">Showing <strong>${total}</strong> items</span>`
            : `<span class="mkt-results-count"><strong>${found}</strong> of ${total} items</span>${query ? `&nbsp;for&nbsp;<span class="mkt-results-query">"${escHtml(query)}"</span>` : ''}`;
        }
      };
      if (instant) run(); else _debounceTimer = setTimeout(run, 250);
    };

    // ── Event listeners ────────────────────────────
    catPills.forEach(p => p.addEventListener('click', () => {
      catPills.forEach(x => x.classList.remove('active'));
      p.classList.add('active');
      filterMarket(true);
    }));
    [buyToggle, rentToggle].forEach(toggle => toggle.addEventListener('change', () => {
      if (!buyToggle.checked && !rentToggle.checked) {
        const other = toggle === buyToggle ? rentToggle : buyToggle;
        other.checked = true;
      }
      filterMarket(true);
    }));
    [sortSelect, conditionFilter].forEach(control => control.addEventListener('change', () => filterMarket(true)));
    searchInput?.addEventListener('input', () => filterMarket(false));
    collegeFilter?.addEventListener('input', () => filterMarket(false));
    priceMin?.addEventListener('input', () => filterMarket(false));
    priceMax?.addEventListener('input', () => filterMarket(false));

    // Reset all filters
    resetBtn?.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      if (collegeFilter) collegeFilter.value = '';
      if (priceMin) priceMin.value = '';
      if (priceMax) priceMax.value = '';
      if (buyToggle) buyToggle.checked = true;
      if (rentToggle) rentToggle.checked = true;
      if (sortSelect) sortSelect.value = 'newest';
      document.getElementById('conditionFilter').value = '';
      catPills.forEach(p => p.classList.remove('active'));
      catPills[0]?.classList.add('active');
      catPills[0]?.parentElement.scrollTo({left: 0});
      searchInput.focus({preventScroll: true});
      filterMarket(true);
    });

    // ── URL param deep-link ────────────────────────
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    if(mode === 'buy') rentToggle.checked=false;
    if(mode === 'rent') buyToggle.checked=false;
    const category=Array.from(catPills).find(p=>p.dataset.category===params.get('category'));
    if(category){catPills.forEach(p=>p.classList.toggle('active',p===category));}
    const urlQ = params.get('q');
    const urlCollege = params.get('location') || params.get('college');
    const urlMin = params.get('min');
    const urlMax = params.get('max');
    if (urlQ && searchInput) searchInput.value = urlQ;
    if (urlCollege && collegeFilter) collegeFilter.value = urlCollege;
    if (urlMin && priceMin) priceMin.value = urlMin;
    if (urlMax && priceMax) priceMax.value = urlMax;

    if (params.has('condition')) conditionFilter.value = params.get('condition');
    if (params.has('sort')) sortSelect.value = params.get('sort');
    if (!sortSelect.value) sortSelect.value = 'newest';
    if (priceMin.value || priceMax.value || conditionFilter.value || sortSelect.value !== 'newest') {
      document.querySelector('.cf-filters').open = true;
    }
    if (category) {
      const strip = category.parentElement;
      strip.scrollLeft = category.getBoundingClientRect().left - strip.getBoundingClientRect().left - (strip.clientWidth - category.clientWidth) / 2;
    }
    document.addEventListener('cf:listings',()=>{
      boostedIds=getBoostedIds();
      ALL_LISTINGS.splice(0,ALL_LISTINGS.length,...data.marketplace,...userListingsRaw);
      ALL_LISTINGS.forEach(item=>item.isBoosted=boostedIds.has(String(item.id))||boostedIds.has(String(item.name)));
      if(grid)filterMarket(true);
    });
    if (grid) filterMarket(true);
  }


  if(['home','marketplace','listing'].includes(page)){
    import('./shop-tools.js').then(({shopping})=>shopping({catalogue,byKey,listingUrl,prices,categoryLabels}));
  }

  // 4. GLOBAL UI COMPONENTS (MODALS & SLATES)
  const lightbox = document.createElement("div");
  lightbox.className = "work-lightbox";
  lightbox.innerHTML = `<button class="lightbox-backdrop"></button><div class="lightbox-panel"><button class="lightbox-close">×</button><img class="lightbox-image" src=""><div class="lightbox-copy"><strong class="lightbox-title"></strong><span class="lightbox-owner"></span></div></div>`;
  document.body.appendChild(lightbox);

  // One accessible quick view for every homepage and related maker.
  const bookingSlate = document.createElement('dialog');
  bookingSlate.id = 'creatorPreview';
  bookingSlate.className = 'booking-slate';
  bookingSlate.setAttribute('aria-labelledby','cpName');
  document.body.append(bookingSlate);
  bookingSlate.onclose = () => bookingSlate.classList.remove('is-open');
  bookingSlate.onclick = event => {
    if (event.target === bookingSlate) bookingSlate.close();
  };

  function openBookingSlate(id) {
    const p = allProfiles.find(profile => profile.id === id);
    if (!p) return;
    const safe = KKApi.escape;
    const rupees = value => '₹' + Number(value).toLocaleString('en-IN');
    const range = registeredSellers.includes(p) ? null : p.priceRange;
    const related = allProfiles.filter(other => other !== p &&
      other.hobbies?.some(skill => p.hobbies?.includes(skill))).slice(0,3);
    const own = p.email && p.email === KKState.kk_user_email;
    const pending = KKState.kk_bookings?.some(b => b.kind === 'creator' && b.status === 'Requested' &&
      b.requester === KKState.kk_user_email && (b.owner ? b.owner === p.email : b.name === p.name));
    const scores = (KKState.kk_feedback || []).filter(row => p.email && row.targetEmail === p.email);
    const rating = scores.length ? (scores.reduce((total,row)=>total+row.rating,0)/scores.length).toFixed(1) : p.rating;
    const works = [{src:p.image,title:p.name},...(p.gallery || []).filter(w=>w.src && w.src!==p.image)];
    const icon = name => '<img class="cp-icon" alt="" src="/assets/icons/'+name+'.svg">';
    const profilePath = '/profiles.html?maker=' + encodeURIComponent(p.id);
    const loggedIn = !!KKState.kk_current_user;
    bookingSlate.innerHTML = `
      <div class="cp-layout">
        <button class="cp-close" aria-label="Close profile" autofocus>${icon('x')}</button>
        <div class="cp-photo">
          <img class="cp-main" src="${safe(p.image)}" alt="${safe(p.name)}">
          ${works.length>1 ? `<div class="cp-strip" role="group" aria-label="Portrait and selected work">
            ${works.map((w,i)=>`<button aria-label="${safe(w.title || 'Work '+i)}" aria-pressed="${i===0}"><img src="${safe(w.src)}" alt=""></button>`).join('')}
          </div>` : ''}
        </div>
        <div class="cp-info">
          <div class="cp-copy">
            <div class="cp-kicker">Meet the maker ${rating ? `<span>★ ${safe(rating)} · ${safe(scores.length || p.reviews || 0)} ratings</span>` : ''}</div>
            <h2 id="cpName">${safe(p.name)}</h2>
            <div class="cp-role">${safe(p.title)}</div>
            <p class="cp-bio">${safe(p.bio)}</p>
            <div class="cp-tags">${(p.hobbies || []).map(h=>`<span>${safe(h)}</span>`).join('')}</div>
            ${p.email ? `<a class="cp-line" href="mailto:${safe(p.email)}">${icon('inbox')}${safe(p.email)}</a>` : ''}
            ${p.location ? `<div class="cp-line">${icon('map-pin')}${safe(p.location)}</div>` : ''}
            ${related.length ? `<details><summary>Similar makers</summary>${related.map(other=>`<button data-book-profile="${safe(other.id)}">${safe(other.name)} ↗</button>`).join('')}</details>` : ''}
          </div>
          <form class="cp-book">
            ${own || pending ? `<a class="cp-submit" href="my-profile.html${own?'':'#requests'}">${own?'Manage my profile':'View pending request'} →</a>` : `
              <label for="cpAmount">Your budget <span>₹ <input id="cpAmount" type="number" inputmode="numeric" min="${range?.min ?? 1}" ${range?`max="${range.max}" value="${range.defaultValue}"`:''} required></span></label>
              ${range ? `<input class="cp-range" aria-label="Adjust budget in rupees" type="range" min="${range.min}" max="${range.max}" value="${range.defaultValue}">
                <div class="cp-limits"><span>${rupees(range.min)}</span><span>${rupees(range.max)}</span></div>` : ''}
              <button type="submit" class="cp-submit">${loggedIn?'Send booking request':'Sign in to request'} ${icon('arrow-up-right')}</button>`}
            <div class="cf-pay-trigger-row" style="justify-content:center;margin-top:6px;">
              <button type="button" class="cf-pay-note-link" data-cp-pay-preview>Preview Razorpay UI</button>
              <a class="cf-pay-note-link" data-cp-pay-page href="/creator-checkout.html?maker=${encodeURIComponent(p.id)}">Checkout page ↗</a>
            </div>
            <a class="cp-full" href="${profilePath}">View full portfolio ${icon('arrow-right')}</a>
          </form>
        </div>
      </div>`;
    const find = selector=>bookingSlate.querySelector(selector);
    find('.cp-close').onclick=()=>bookingSlate.close();
    const thumbs=bookingSlate.querySelectorAll('.cp-strip button');
    thumbs.forEach((button,i)=>button.onclick=()=>{
      thumbs.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      find('.cp-main').src=works[i].src;
      find('.cp-main').alt=works[i].title || p.name;
      find('.cp-photo').classList.toggle('cp-art',i!==0);
      find('.cp-full').href=profilePath+(i?'&work='+((p.gallery||[]).indexOf(works[i])+1):'');
    });
    const amount=find('#cpAmount'), slider=find('.cp-range');
    const cpPayPreview=find('[data-cp-pay-preview]'), cpPayPage=find('[data-cp-pay-page]');
    const syncCpHref=()=>{if(cpPayPage&&amount)cpPayPage.href='/creator-checkout.html?maker='+encodeURIComponent(p.id)+'&amount='+encodeURIComponent(amount.value||String(range?.defaultValue||950));};
    syncCpHref();
    if(cpPayPreview){
      cpPayPreview.onclick=async()=>{
        const {openCreatorPaymentModal}=await import('/assets/js/creator-payment.js');
        openCreatorPaymentModal({
          creatorId:p.id,
          creatorName:p.name,
          creatorRole:p.title,
          creatorEmail:p.email,
          creatorAvatar:p.image,
          amount:Number(amount?.value)||range?.defaultValue||950,
          requestKind:'Creator studio preview',
        });
      };
    }
    if (slider) {
      slider.oninput=()=>{amount.value=slider.value;syncCpHref();};
      amount.oninput=()=>{if(amount.validity.valid)slider.value=amount.value;syncCpHref();};
    } else if (amount) {
      amount.oninput=syncCpHref;
    }
    find('form').onsubmit=async event=>{
      event.preventDefault();
      const submit=find('button[type=submit]');
      if(!submit || submit.disabled) return;
      if(!loggedIn) {
        location.assign('/login.html?redirect='+encodeURIComponent(find('.cp-full').getAttribute('href')+'&budget='+amount.value));
        return;
      }
      submit.disabled=true;
      try { await KKApi.book('creator',p.id,'Rs '+amount.value); }
      finally { submit.disabled=false; }
    };
    bookingSlate.classList.add('is-open');
    if (!bookingSlate.open) {
      bookingSlate.showModal();
      bookingSlate.dispatchEvent(new Event('cf:panel-open', {bubbles:true}));
    }
    find('.cp-close').focus({preventScroll:true});
  }

  // 5. GLOBAL EVENTS
  document.addEventListener("click", (e) => {
    const contact=e.target.closest('[data-contact-listing]');
    if(contact){
      if(contact.dataset.student==='true')startChat(encodeURIComponent(contact.dataset.contactListing),encodeURIComponent(contact.dataset.contactSeller));
      else KKApi.book('item',contact.dataset.contactListing);
      return;
    }
    const bookP = e.target.closest("[data-book-profile]");
    if(bookP) { openBookingSlate(bookP.dataset.bookProfile); return; }

    const bookM = e.target.closest("[data-book-mentor]");
    if(bookM) {
      const m = data.mentors[bookM.dataset.bookMentor];
      KKApi.book('mentor',m.name);
      return;
    }

    const bookI = e.target.closest("[data-book-item]");
    if(bookI) {
      const list = [...data.marketplace, ...userListingsRaw];
      const i = list[bookI.dataset.bookItem];
      window.location.href = `mailto:${i.sellerContact || 'marketplace@craftified.in'}?subject=Marketplace inquiry: ${i.name}&body=Hi ${i.seller}, is this ${i.name} still available?`;
      return;
    }

    const preview = e.target.closest(".work-preview-item");
    const showcase = e.target.closest(".showcase-btn");
    
    if(preview || showcase) {
      const src = preview ? preview.src : showcase.dataset.workSrc;
      const title = preview ? preview.alt : showcase.dataset.workTitle;
      const owner = showcase ? showcase.dataset.workOwner : "";
      
      lightbox.querySelector(".lightbox-image").src = src;
      lightbox.querySelector(".lightbox-title").textContent = title;
      lightbox.querySelector(".lightbox-owner").textContent = owner;
      lightbox.classList.add("is-open");
      document.body.classList.add("lightbox-open");
      return;
    }

    if(e.target.closest(".lightbox-close, .lightbox-backdrop")) { lightbox.classList.remove("is-open"); document.body.classList.remove("lightbox-open"); }
  });

  // 6. ONBOARDING OVERLAY (Only show for first-time visitors)
  const onboarding = document.getElementById('onboardingOverlay');
  if(onboarding && localStorage.getItem('kk_onboarded') !== 'true') {
    setTimeout(() => {
      onboarding.classList.add('active');
      document.body.style.overflow = 'hidden';
    }, 1200);
  } else if (onboarding) {
    onboarding.remove();
  }

  // Cursor animations removed for clean UI

  // 7. ENTRANCE ANIMATIONS & TILT
  document.addEventListener("DOMContentLoaded", () => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => { if(entry.isIntersecting) { entry.target.classList.add("is-visible"); observer.unobserve(entry.target); } });
    }, { threshold: 0.1 });
    document.querySelectorAll("section, .profile-card, .market-card").forEach(s => { s.classList.add("reveal-on-scroll"); observer.observe(s); });

    // Card tilt removed
  });

  // 8. NAVIGATION & UTILS
  const backToTop = document.getElementById('backToTop');
  if (backToTop) {
    const toggleBackToTop = () => {
      const visible = window.scrollY > 300;
      backToTop.hidden = !visible;
      backToTop.classList.toggle('scrolled', visible);
    };
    window.addEventListener('scroll', toggleBackToTop, {passive: true});
    toggleBackToTop();
    backToTop.addEventListener('click', () => {
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({top: 0, behavior: reduced ? 'instant' : 'smooth'});
    });
  }

})();
