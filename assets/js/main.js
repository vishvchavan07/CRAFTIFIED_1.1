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
  const userListingsRaw = (() => { try { return KKState.kk_user_listings; } catch(e){ return []; } })();
  
  const registeredSellers = (() => {
    try {
      const users = KKState.kk_users;
      return users
        .filter(u => (u.roles || []).includes('seller'))
        .map(u => ({
          id: u._id || 'usr_' + (u.email ? u.email.replace(/[^a-z0-9]/gi, '') : 'sel'),
          name: u.fullName || u.email.split('@')[0],
          title: u.bio ? u.bio.slice(0, 40) : 'Creative Campus Seller',
          bio: u.bio || 'Campus student offering custom artwork and creative crafts.',
          image: (u.portfolioImages && u.portfolioImages[0]) ? (typeof u.portfolioImages[0] === 'string' ? u.portfolioImages[0] : (u.portfolioImages[0].data || u.portfolioImages[0].url)) : `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(u.fullName || 'Seller')}&backgroundColor=2f5d50&color=fff`,
          verifiedBadge: u.reviewStatus === 'approved',
          hobbies: ['Artist', 'Crafts', 'Custom Work'],
          rating: null,
          ratingCount: 1,
          location: u.college || 'Campus Member',
          priceRange: { min: 50, max: 2000, defaultValue: 250 },
          email: u.email || '',
          gallery: (u.portfolioImages || []).map((img, i) => ({
            id: 'wg_' + i,
            title: 'Portfolio Piece ' + (i + 1),
            src: typeof img === 'string' ? img : (img.data || img.url || '')
          })).filter(w => w.src)
        }));
    } catch(e) { return []; }
  })();

  const userProfilesCount = userProfilesRaw.length;
  const userListingsCount = userListingsRaw.length;
  
  // Show registered sellers & active student creators at the top so their profile is instantly discoverable
  const allProfiles = [...registeredSellers.filter(u=>!userProfilesRaw.some(p=>p.email===u.email)), ...userProfilesRaw, ...data.featuredProfiles, ...data.extraProfiles];

  // 1. INITIALIZE THEME
  const currentTheme = localStorage.getItem('kk-theme') || 'dark-cold';
  document.documentElement.setAttribute('data-theme', currentTheme);

  // 1. DYNAMIC NAVBAR SEARCH INJECTION
  // Inject the global search widget into the navbar on all pages
  const navLinks = document.querySelector('.nav-links');
  const navMobileDropdown = document.querySelector('.nav-mobile-dropdown');
  if (navLinks && !document.getElementById('globalSearchBtn')) {
    const searchHtml = `
      <div class="global-search-widget" style="position:relative; display:inline-flex; align-items:center; margin-left:15px;">
        <button id="globalSearchBtn" style="background:none; border:none; color:var(--text-primary); font-size:1.2rem; cursor:pointer; padding:5px; transition:color 0.2s;" aria-label="Search site">🔍</button>
        <div id="globalSearchDropdown" style="position:absolute; top:45px; right:0; background:var(--card-bg); border:1px solid var(--border); border-radius:12px; padding:12px; width:280px; display:none; flex-direction:column; gap:10px; box-shadow:var(--shadow); z-index:100;">
          <input type="text" id="globalSearchInput" placeholder="Search profiles, items, etc..." style="width:100%; padding:10px; border-radius:8px; border:1px solid var(--border); background:var(--surface); color:var(--text-primary); font-family:inherit; outline:none;">
          <button id="globalSearchSubmit" class="button btn-primary" style="padding:8px;">Search</button>
        </div>
      </div>
    `;
    navLinks.insertAdjacentHTML('beforeend', searchHtml);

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
        matchedProfiles:allProfiles.filter(p=>matches(p.name,p.title,...(p.hobbies||[]))).slice(0,3),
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
            <img src="${p.image||'assets/images/profiles/ppp.jpeg'}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;">
            <div style="font-size:0.85rem;font-weight:600;">${escHtml(p.name)} <span style="font-size:0.7rem;font-weight:400;color:var(--text-secondary);display:block;">${escHtml(p.title||'User')}</span></div>
          </a>`;
        });
      }
      if (matchedItems.length) {
        html += `<div style="font-size:0.75rem; color:var(--text-secondary); font-weight:700; margin-top:8px;">MARKETPLACE</div>`;
        matchedItems.forEach(i => {
          html += `<a href="marketplace.html?q=${encodeURIComponent(i.name)}" style="display:flex; align-items:center; gap:10px; text-decoration:none; color:var(--text-primary); padding:6px; border-radius:6px; background:var(--card-bg); border:1px solid var(--border);">
            <img src="${i.image||''}" style="width:30px;height:30px;border-radius:6px;object-fit:cover;">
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

  // Load verified badges from kk_users for user-created profiles
  function getVerifiedEmails() {
    try {
      const users = KKState.kk_users;
      return new Set(users.filter(u => u.verifiedBadge).map(u => u.email));
    } catch(e) { return new Set(); }
  }
  const verifiedEmails = getVerifiedEmails();

  function profileCard(profile) {
    // Check verified status: either profile flag or matched by email in kk_users
    const isVerified = profile.verifiedBadge || (profile.email && verifiedEmails.has(profile.email));
    const verifiedBadge = isVerified
      ? `<span style="display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:50px;font-size:0.72rem;font-weight:700;background:rgba(34,197,94,0.12);color:#16a34a;border:1px solid rgba(34,197,94,0.25);margin-left:8px;">✅ Verified</span>`
      : '';

    let hobbyTags = (profile.hobbies || []).map(h => `<span class="tag">${escHtml(h)}</span>`).join("");
    let galleryHtml = '';
    if(profile.gallery && profile.gallery.length > 0){
      galleryHtml = `
        <div class="works-preview" style="display:flex; gap:8px; overflow-x:auto; margin: 12px 0; padding-bottom:6px; scrollbar-width: none;">
          ${profile.gallery.map(work => `
            <img src="${work.src}" 
                 onerror="this.src='https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(work.title)}&backgroundColor=120A05';" 
                 alt="${escHtml(work.title)}" 
                 class="work-preview-item" 
                 style="width:90px; height:90px; border-radius:10px; object-fit:cover; flex-shrink:0; border:1px solid var(--border); cursor:zoom-in;">
          `).join("")}
        </div>
      `;
    }

    let stats = { avg: profile.rating || null, count: profile.reviews || 0 };
    if (window.KKFeedback) {
      const email = profile.email || profile.id + '@example.com';
      const actualStats = KKFeedback.getStatsForUser(email);
      if (actualStats.count > 0) stats = actualStats;
    }

    return `
    <div class="profile-card" data-profile-id="${profile.id}" data-verified="${isVerified}">
      <div>
          <div style="display:flex; align-items:center; gap:16px; margin-bottom:16px;">
            <img src="${profile.image || ''}" style="width:80px;height:80px;border-radius:50%;object-fit:cover; border:3px solid var(--accent); padding:3px; background:var(--surface);" alt="${escHtml(profile.name)}">
            <div>
              <div style="display:flex;align-items:center;flex-wrap:wrap;gap:4px;">
                <h3 style="margin:0;font-size:20px;">${escHtml(profile.name)}</h3>
                ${verifiedBadge}
              </div>
              <p style="margin:2px 0 0;font-size:14px;color:var(--text-secondary);">${escHtml(profile.title)}</p>
            </div>
          </div>
          <div style="background:var(--tag-bg); padding:12px; border-radius:14px; margin-bottom:16px;">
            <p style="margin:0; font-size:14px; opacity:0.9;">${escHtml(profile.bio)}</p>
          </div>
          ${galleryHtml}
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:20px;">
            ${stats.avg ? renderStars(stats.avg) : ''}
            <span style="font-size:15px;font-weight:800;">${stats.avg || 'New creator'}</span>
            <span style="font-size:12px;opacity:0.6;">(${stats.count} reviews)</span>
          </div>
      </div>
      <div class="card-bottom">
        <div class="card-tags">${hobbyTags}</div>
        <button class="button btn-primary" data-book-profile="${profile.id}" style="width:100%;">Book Now</button>
      </div>
    </div>`;
  }

  function mentorCard(mentor, index) {
    return `
      <article class="mentor-card" data-mentor-id="${index}">
        <div>
          <div style="display:flex; align-items:center; gap:16px; margin-bottom:16px;">
            <img src="${mentor.image}" style="width:70px; height:70px; border-radius:50%; object-fit:cover; border:3px solid var(--accent); padding:3px; background:var(--surface);" alt="${escHtml(mentor.name)}">
            <div>
              <h3 style="margin:0; font-size:18px;">${escHtml(mentor.name)}</h3>
              <p style="margin:2px 0 0; font-size:14px; color:var(--accent); font-weight:700;">${escHtml(mentor.subject)}</p>
              <p style="margin:0; font-size:12px; opacity:0.6;">${escHtml(mentor.mode)}</p>
            </div>
          </div>
          <div style="background:var(--tag-bg); padding:12px; border-radius:14px; margin-bottom:16px;">
            <p style="margin:0; font-size:14px; opacity:0.9; line-height:1.5;">${escHtml(mentor.description)}</p>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
            <div style="display:flex; flex-direction:column; gap:4px;">
              ${renderStars(mentor.rating)}
              <span style="font-size:12px; opacity:0.6;">${mentor.rating} Rating</span>
            </div>
            <div style="text-align:right;">
              <div style="font-weight:800; font-size:1.1rem; color:var(--text-primary);">${mentor.price}</div>
              <small style="opacity:0.6; font-size:11px;">${mentor.freeOption}</small>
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

  function prices(item) {
    return [item.price, item.alternate].filter(Boolean).join(' · ').replace(/Rs\.?\s*/gi,'₹');
  }

  function marketplaceCard(item) {
    const meta = [item.condition, item.location || item.college, item.negotiable && 'Negotiable'].filter(Boolean);
    if (item.isBoosted) meta.push('Featured');
    return `<article class="cf-card"><a href="${escHtml(listingUrl(item))}">
      <img src="${escHtml(item.image)}" loading="lazy" alt="${escHtml(item.name)}">
      <div class="cf-copy"><h3>${escHtml(item.name)}</h3><div class="cf-price">${escHtml(prices(item))}</div>
      <p class="cf-meta">${escHtml(meta.join(' · '))}</p></div></a></article>`;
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
  if (page === 'home') {
    const newest = [...catalogue].sort((a,b)=>(Date.parse(b.listedAt)||0)-(Date.parse(a.listedAt)||0));
    const featured = new Set(KKState.kk_boosts.filter(b=>Date.parse(b.expiresAt)>Date.now()).map(b=>b.listingId));
    const promoted = newest.filter(item=>featured.has(item.id));
    document.getElementById('homeListings').innerHTML = newest.slice(0,4).map(marketplaceCard).join('');
    if(promoted.length){
      document.getElementById('promoted').hidden=false;
      document.getElementById('promotedListings').innerHTML=promoted.slice(0,4).map(marketplaceCard).join('');
    }
    document.getElementById('homeMakers').innerHTML = allProfiles.slice(0,4).map(p=>`
      <button class="cf-maker" data-book-profile="${escHtml(p.id)}"><img src="${escHtml(p.image)}" alt="">
      <span><strong>${escHtml(p.name)}</strong><small>${escHtml(p.title)}</small></span></button>`).join('');
  }

  if (page === 'listing') {
    const key=new URLSearchParams(location.search).get('id');
    const item=catalogue.find(i=>(i.id || i.name)===key);
    const detail=document.getElementById('listingDetail');
    if(item){
      document.title=item.name+' · CRAFTIFIED';
      const seller=KKState.kk_users.find(u=>u.email===item.sellerContact);
      detail.innerHTML=`<div class="cf-detail"><figure><img src="${escHtml(item.image)}" alt="${escHtml(item.name)}">
      ${item.alternateImage ? '<img loading="lazy" src="'+escHtml(item.alternateImage)+'" alt="Second view">' : ''}</figure>
      <section><p>${escHtml(item.category)}</p><h1>${escHtml(item.name)}</h1><p class="cf-price">${escHtml(prices(item))}</p>
      <p>${escHtml([item.condition,item.size,item.location || item.college,item.negotiable && 'Negotiable'].filter(Boolean).join(' · '))}</p>
      <p>${escHtml(item.description)}</p><h2>Seller</h2><p>${escHtml(item.seller)} ${seller?.verifiedBadge ? ' · Approved seller' : ''}</p>
      <button class="cf-primary cf-contact" data-contact-listing="${escHtml(item.id || item.name)}" data-contact-seller="${escHtml(item.sellerContact || '')}" data-student="${!!item.isUserListing}">${item.isUserListing ? 'Message seller' : 'Request availability'}</button>
      <p><a href="emergency-contacts.html">Meet in a public place · Safety centre →</a></p></section></div>`;
      const related=catalogue.filter(i=>i!==item && i.category===item.category).slice(0,4);
      if(related.length)detail.insertAdjacentHTML('beforeend','<h2>Related listings</h2><div class="cf-grid">'+related.map(marketplaceCard).join('')+'</div>');
    }
  }

  if (page === "profiles") {
    const grid = document.getElementById("allProfiles");
    const searchInput = document.getElementById("profileSearch");
    const pills = document.querySelectorAll(".filter-pill");

    const filterProfiles = () => {
      const activeFilter = document.querySelector('.filter-pill.active')?.dataset.filter || 'all';
      const searchVal = (searchInput?.value || '').toLowerCase().trim();
      
      const filtered = allProfiles.filter(p => {
        // 'verified' filter pill support
        const isVerified = p.verifiedBadge || (p.email && verifiedEmails.has(p.email));
        if (activeFilter === 'verified' && !isVerified) return false;
        const catMatch = (activeFilter === 'verified' || activeFilter === 'all' || p.title.toLowerCase().includes(activeFilter.toLowerCase()) || (p.hobbies || []).some(h => h.toLowerCase().includes(activeFilter.toLowerCase())));
        const searchMatch = !searchVal || p.name.toLowerCase().includes(searchVal) || (p.hobbies || []).some(h => h.toLowerCase().includes(searchVal)) || (p.title || '').toLowerCase().includes(searchVal);
        return catMatch && searchMatch;
      });

      grid.innerHTML = filtered.length ? filtered.map(profileCard).join("") : `<p style="grid-column:1/-1; text-align:center; padding:3rem;">No creators found.</p>`;
    };

    pills.forEach(pill => pill.addEventListener('click', () => {
      pills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      filterProfiles();
    }));
    if(searchInput) searchInput.addEventListener('input', filterProfiles);
    
    // URL param wiring
    const urlSearch = new URLSearchParams(window.location.search).get('search');
    if(urlSearch && searchInput) {
      searchInput.value = urlSearch;
    }
    if(grid) filterProfiles();
  }

  if (page === "mentors") {
    const grid = document.getElementById("mentorCards");
    const subjectPills = document.querySelectorAll('.filter-pill');
    const freeToggle = document.getElementById('freeToggle');

    const search=document.getElementById('mentorSearch');
    search.value=new URLSearchParams(location.search).get('q')||'';
    const filterMentors = () => {
      const activeFilter = document.querySelector('.filter-pill.active')?.dataset.filter || 'all';
      const freeOnly = freeToggle?.checked || false;
      const list = data.mentors.filter(m => (m.name+' '+m.subject).toLowerCase().includes(search.value.trim().toLowerCase()) && (activeFilter === 'all' || m.subject === activeFilter) && (freeOnly ? /free/i.test(m.freeOption+' '+m.price) : true));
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
    const searchClear = document.getElementById('mktSearchClear');
    const collegeFilter = document.getElementById('mktCollegeFilter');
    const priceMin    = document.getElementById('mktPriceMin');
    const priceMax    = document.getElementById('mktPriceMax');
    const resetBtn    = document.getElementById('mktResetBtn');
    const resultsBar  = document.getElementById('mktResultsBar');
    const ALL_LISTINGS = [...data.marketplace, ...userListingsRaw];

    // Read active boosts
    const activeBoosts = KKState.kk_boosts
      .filter(b => new Date(b.expiresAt) > new Date());
    const boostedIds = new Set(activeBoosts.map(b => String(b.listingId)));

    ALL_LISTINGS.forEach(item => {
      item.isBoosted = boostedIds.has(String(item.id)) || boostedIds.has(String(item.name));
    });

    function activePrices(item) {
      const offers = [item.price, item.alternate].filter(Boolean);
      return offers.filter(label=>/rent/i.test(label) ? rentToggle.checked : buyToggle.checked)
        .map(label=>Number(label.replace(/,/g,'').match(/\d+(?:\.\d+)?/)?.[0]))
        .filter(Number.isFinite);
    }

    // ── Main filter/search function ────────────────
    let _debounceTimer = null;
    const filterMarket = (instant) => {
      clearTimeout(_debounceTimer);
      const run = () => {
        const activeCat = document.querySelector('.mkt-pill.active')?.dataset.category || 'all';
        const sortBy    = sortSelect?.value || 'newest';
        const query     = (searchInput?.value || '').toLowerCase().trim();
        const college   = (collegeFilter?.value || '').toLowerCase().trim();
        const minP      = priceMin?.value ? Number(priceMin.value) : null;
        const maxP      = priceMax?.value ? Number(priceMax.value) : null;

        // Toggle clear button
        if (searchClear) searchClear.classList.toggle('show', query.length > 0);

        let list = [...ALL_LISTINGS];
        const condition = document.getElementById('conditionFilter').value;
        if (condition) list = list.filter(item=>item.condition === condition);

        // Category filter
        if (activeCat !== 'all') list = list.filter(m => m.category === activeCat);

        const matchingPrices = item => activePrices(item).filter(price =>
          (minP === null || price >= minP) && (maxP === null || price <= maxP));
        list = list.filter(item=>matchingPrices(item).length);

        // Text search — name, description, category, seller, size, sellerYear
        if (query) {
          list = list.filter(m => {
            const haystack = [m.name, m.description, m.category, m.seller, m.sellerYear, m.size]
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
          grid.innerHTML = list.length
            ? list.map((m) => {
                const idx = ALL_LISTINGS.indexOf(m);
                return marketplaceCard(m, idx, query);
              }).join('')
            : `<p style="grid-column:1/-1; text-align:center; padding:3rem; opacity:0.6;">
                No items match your search${query ? ` for "<strong>${escHtml(query)}</strong>"` : ''}. Try a different keyword.
               </p>`;
        }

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
    [buyToggle, rentToggle, sortSelect, document.getElementById('conditionFilter')].forEach(el => el?.addEventListener('change', () => filterMarket(true)));
    searchInput?.addEventListener('input', () => filterMarket(false));
    collegeFilter?.addEventListener('input', () => filterMarket(false));
    priceMin?.addEventListener('input', () => filterMarket(false));
    priceMax?.addEventListener('input', () => filterMarket(false));

    // Clear button
    searchClear?.addEventListener('click', () => {
      searchInput.value = '';
      searchClear.classList.remove('show');
      filterMarket(true);
    });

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
      if (searchClear) searchClear.classList.remove('show');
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

    if (grid) filterMarket(true);
  }


  // 4. GLOBAL UI COMPONENTS (MODALS & SLATES)
  const lightbox = document.createElement("div");
  lightbox.className = "work-lightbox";
  lightbox.innerHTML = `<button class="lightbox-backdrop"></button><div class="lightbox-panel"><button class="lightbox-close">×</button><img class="lightbox-image" src=""><div class="lightbox-copy"><strong class="lightbox-title"></strong><span class="lightbox-owner"></span></div></div>`;
  document.body.appendChild(lightbox);

  const bookingSlate = document.createElement("div");
  bookingSlate.className = "booking-slate";
  bookingSlate.innerHTML = `
    <button class="slate-backdrop"></button>
    <section class="slate-panel">
      <button class="slate-close">×</button>
      <div class="slate-grid">
        <div class="slate-media"><div class="slate-visual-container"><img class="slate-main-photo" src=""><div class="floating-crafts"></div><div class="slate-rating-overlay"></div></div></div>
        <div class="slate-content">
          <span class="eyebrow">SELLER PROFILE</span>
          <h2 class="slate-name"></h2>
          <p class="slate-title" style="color:var(--accent); font-weight:700; margin:4px 0 16px;"></p>
          <p class="slate-bio" style="line-height:1.6; opacity:0.9; margin-bottom:20px;"></p>
          <div class="slate-tags"></div>
          <div class="slate-contact">
            <div class="contact-item"><strong>GMAIL</strong><a class="slate-email" href="#"></a></div>
            <div class="contact-item"><strong>SPOT</strong><span class="slate-location"></span></div>
          </div>
          <div class="price-slider-card">
            <div style="display:flex; justify-content:space-between; margin-bottom:12px;"><strong>Your budget</strong><span class="slider-value" style="color:var(--accent); font-weight:800;"></span></div>
            <input class="booking-range" type="range" style="width:100%;">
            <div style="display:flex; justify-content:space-between; font-size:0.8rem; opacity:0.6; margin-top:8px;"><span class="slider-min"></span><span class="slider-max"></span></div>
          </div>
          <div class="slate-actions">
            <button class="button btn-primary slate-request-btn" style="width:100%; padding:16px; font-weight:800;">Send Booking Request</button>
          </div>
        </div>
      </div>
    </section>`;
  document.body.appendChild(bookingSlate);

  let currentProfile = null;

  function openBookingSlate(id) {
    currentProfile = allProfiles.find(p => p.id === id);
    if (!currentProfile) return;
    bookingSlate.querySelector(".slate-main-photo").src = currentProfile.image;
    bookingSlate.querySelector(".slate-name").textContent = currentProfile.name;
    bookingSlate.querySelector(".slate-title").textContent = currentProfile.title;
    bookingSlate.querySelector(".slate-bio").textContent = currentProfile.bio;
    bookingSlate.querySelector(".slate-tags").innerHTML = (currentProfile.hobbies || []).map(h => `<span class="tag">${escHtml(h)}</span>`).join("");
    bookingSlate.querySelector(".slate-email").textContent = currentProfile.email;
    bookingSlate.querySelector(".slate-email").href = `mailto:${currentProfile.email}`;
    bookingSlate.querySelector(".slate-location").textContent = currentProfile.location;
    
    const range = bookingSlate.querySelector(".booking-range");
    const val = bookingSlate.querySelector(".slider-value");
    range.min = currentProfile.priceRange.min;
    range.max = currentProfile.priceRange.max;
    range.value = currentProfile.priceRange.defaultValue;
    const updateP = () => val.textContent = `Rs ${range.value}`;
    range.oninput = updateP; updateP();

    // Similar creators
    const content = bookingSlate.querySelector(".slate-content");
    content.querySelectorAll(".similar-creators-section").forEach(s => s.remove());
    const similar = allProfiles.filter(p => p.id !== currentProfile.id && (p.hobbies || []).some(h => (currentProfile.hobbies || []).includes(h))).slice(0, 3);
    if(similar.length > 0) {
      const div = document.createElement("div");
      div.className = "similar-creators-section";
      div.innerHTML = `<h4 style="margin:24px 0 12px; font-size:0.9rem; opacity:0.6;">SIMILAR CREATORS</h4><div style="display:flex; gap:12px; overflow-x:auto;">${similar.map(s => `<div class="similar-mini" data-book-profile="${s.id}" style="cursor:pointer; text-align:center; min-width:80px;"><img src="${s.image}" style="width:50px; height:50px; border-radius:50%; object-fit:cover;"><p style="font-size:10px; margin-top:4px;">${escHtml(s.name.split(' ')[0])}</p></div>`).join('')}</div>`;
      content.appendChild(div);
    }

    bookingSlate.classList.add("is-open");
    document.body.classList.add("lightbox-open");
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

    const reqBtn = e.target.closest(".slate-request-btn");
    if(reqBtn) {
      KKApi.book('creator',currentProfile.id,bookingSlate.querySelector('.slider-value').textContent);
      bookingSlate.classList.remove("is-open");
      document.body.classList.remove("lightbox-open");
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
    if(e.target.closest(".slate-close, .slate-backdrop")) { bookingSlate.classList.remove("is-open"); document.body.classList.remove("lightbox-open"); }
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
    window.addEventListener('scroll', () => {
      backToTop.style.opacity = window.scrollY > 300 ? '1' : '0';
      backToTop.style.pointerEvents = window.scrollY > 300 ? 'auto' : 'none';
    });
    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

})();
