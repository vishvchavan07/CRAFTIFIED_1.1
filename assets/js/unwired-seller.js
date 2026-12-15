// Compiled from assets/ts/unwired-seller.ts — do not edit directly.
// Unwired Seller Registration & Instant Website Display Showcase (TypeScript + HTML5 + CSS3)
// Intentionally kept unwired from SQLite DB persistence: stores uploads & seller info client-side only
// once a user has authenticated via login/signup, and merges into KKState for instant site rendering.

export const UNWIRED_STORAGE_KEY = 'kk_unwired_seller_preview_v1';

                                       
                
               
                 
               
                   
                            
                      
 

                                       
             
               
                
                
              
                
                
                   
                  
                
                   
                    
                                                                      
                                                                               
                       
                    
                      
                       
                    
 

                                       
             
               
                
                                 
                      
                      
                      
                
                     
                 
                      
                        
               
                    
                      
                      
                   
               
                          
                           
                    
                      
                   
                       
 

                               
                                  
                                   
                                   
 

                      
               
              
                 
                
                    
                   
                
               
                   
                        
                          
                              
 

                         
                             
                         
                                      
                          
                                            
                                            
                                     
 

function getKKState()                       {
  return (window                                          ).KKState || null;
}

function escapeHtml(value         )         {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch] || ch));
}

export function readUnwiredStore()               {
  try {
    const raw = localStorage.getItem(UNWIRED_STORAGE_KEY);
    if (!raw) return { sellers: [], profiles: [], listings: [] };
    const parsed = JSON.parse(raw)                         ;
    return {
      sellers: Array.isArray(parsed.sellers) ? parsed.sellers : [],
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      listings: Array.isArray(parsed.listings) ? parsed.listings : [],
    };
  } catch {
    return { sellers: [], profiles: [], listings: [] };
  }
}

export function writeUnwiredStore(store              )          {
  try {
    localStorage.setItem(UNWIRED_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export function clearUnwiredStore()       {
  try {
    localStorage.removeItem(UNWIRED_STORAGE_KEY);
  } catch {
    // Ignore storage lock failures
  }
}

export function getAuthenticatedUser()                    {
  const state = getKKState();
  if (!state || state.kk_user_logged_in !== 'true' || !state.kk_current_user?.email) {
    return null;
  }
  return state.kk_current_user;
}

export function isUnwiredSellerActive(email         )          {
  if (!email) return false;
  const store = readUnwiredStore();
  return store.sellers.some(s => s.email.toLowerCase() === email.toLowerCase());
}

export function hydrateUnwiredIntoState(dispatchLive = false)       {
  const state = getKKState();
  if (!state) return;
  const store = readUnwiredStore();
  if (!Array.isArray(state.kk_users)) state.kk_users = [];
  if (!Array.isArray(state.kk_user_profiles)) state.kk_user_profiles = [];
  if (!Array.isArray(state.kk_user_listings)) state.kk_user_listings = [];

  for (const seller of store.sellers) {
    const existing = state.kk_users.find(u => u.email?.toLowerCase() === seller.email.toLowerCase());
    if (existing) {
      const roles = Array.isArray(existing.roles) ? [...existing.roles] : ['buyer'];
      if (!roles.includes('seller')) roles.push('seller');
      existing.roles = roles;
      if (!existing.bio && seller.bio) existing.bio = seller.bio;
      if (seller.portfolioImages.length && (!existing.portfolioImages || !existing.portfolioImages.length)) {
        existing.portfolioImages = [...seller.portfolioImages];
      }
    } else {
      state.kk_users.unshift({
        _id: 'unwired_' + seller.email.replace(/[^a-z0-9]/gi, ''),
        email: seller.email,
        fullName: seller.name,
        name: seller.name,
        college: seller.college || 'Unwired Studio Preview',
        bio: seller.bio || 'Seller showcase (Unwired DB preview)',
        roles: ['buyer', 'seller'],
        reviewStatus: 'approved',
        verifiedBadge: false,
        portfolioImages: [...seller.portfolioImages],
      });
    }
  }

  for (const prof of store.profiles) {
    const idx = state.kk_user_profiles.findIndex(p => p.email?.toLowerCase() === prof.email.toLowerCase() || p.id === prof.id);
    if (idx >= 0) state.kk_user_profiles[idx] = prof;
    else state.kk_user_profiles.unshift(prof);
  }

  for (const lst of store.listings) {
    const idx = state.kk_user_listings.findIndex(item => item.id === lst.id);
    if (idx >= 0) state.kk_user_listings[idx] = lst;
    else state.kk_user_listings.unshift(lst);
  }

  const user = getAuthenticatedUser();
  if (user?.email) {
    state.kk_unwired_active_seller = isUnwiredSellerActive(user.email);
  }

  if (dispatchLive) {
    document.dispatchEvent(new CustomEvent('cf:live', { detail: { makers: true, listings: true } }));
  }
}

export async function compressPreviewImage(src        , maxSide = 920)                  {
  if (!src || !src.startsWith('data:image/') || src.length < 220_000) return src;
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      try {
        const longest = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const scale = longest > maxSide ? maxSide / longest : 1;
        const width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
        const height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(src);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

function readFileAsDataUrl(file      )                  {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

export async function registerUnwiredSeller(input   
                 
               
                 
 )                                           {
  const user = getAuthenticatedUser();
  if (!user || !user.email) {
    return { ok: false, error: 'Authentic login is required before registering as a seller.' };
  }
  const uploaded           = [];
  for (const file of (input.files || []).slice(0, 6)) {
    const dataUrl = await compressPreviewImage(await readFileAsDataUrl(file));
    if (dataUrl) uploaded.push(dataUrl);
  }
  const store = readUnwiredStore();
  const existingIdx = store.sellers.findIndex(s => s.email.toLowerCase() === user.email .toLowerCase());
  const nextSeller                       = {
    email: user.email,
    name: user.name || user.fullName || user.email.split('@')[0],
    title: input.title?.trim() || 'Independent Studio Seller',
    bio: input.bio?.trim() || user.bio || 'Instant seller showcase (Unwired DB preview).',
    college: user.college || 'CRAFTIFIED Campus Studio',
    portfolioImages: uploaded.length
      ? uploaded
      : (existingIdx >= 0 ? store.sellers[existingIdx].portfolioImages : []),
    activatedAt: new Date().toISOString(),
  };
  if (existingIdx >= 0) store.sellers[existingIdx] = nextSeller;
  else store.sellers.unshift(nextSeller);

  if (uploaded.length) {
    const existingProfileIdx = store.profiles.findIndex(p => p.email.toLowerCase() === user.email .toLowerCase());
    if (existingProfileIdx < 0) {
      store.profiles.unshift({
        id: 'unwired_p_' + Date.now(),
        name: nextSeller.name,
        title: nextSeller.title || 'Independent Creator',
        image: uploaded[0],
        bio: nextSeller.bio || 'Instant seller showcase.',
        story: nextSeller.bio || 'Published directly via instant seller preview (DB unwired).',
        email: nextSeller.email,
        college: nextSeller.college,
        hobbies: ['Custom Work', 'Handmade'],
        gallery: uploaded.map((src, idx) => ({ title: `Showcase Piece ${idx + 1}`, src })),
        priceRange: { min: 199, max: 1499, defaultValue: 499, step: 50 },
        negotiable: true,
        location: nextSeller.college || 'Campus studio',
        unwiredPreview: true,
        createdAt: new Date().toISOString(),
      });
    }
  }

  if (!writeUnwiredStore(store)) {
    return { ok: false, error: 'Browser storage is full. Choose smaller or fewer images.' };
  }
  hydrateUnwiredIntoState(true);
  return { ok: true };
}

function buildUnwiredBanner(title        , desc        , actionsHtml = '')              {
  const wrap = document.createElement('section');
  wrap.className = 'cf-unwired-banner';
  wrap.setAttribute('aria-label', 'Unwired instant preview status');
  wrap.innerHTML = `
    <div class="cf-unwired-head">
      <strong>${escapeHtml(title)}</strong>
      <span class="cf-unwired-badge">Unwired DB · Instant Local Preview</span>
    </div>
    <p>${escapeHtml(desc)}</p>
    ${actionsHtml ? `<div class="cf-unwired-actions">${actionsHtml}</div>` : ''}
  `;
  return wrap;
}

function mountMyProfileUnwired()       {
  const user = getAuthenticatedUser();
  if (!user || !user.email) return;
  const loggedInState = document.getElementById('loggedInState');
  if (!loggedInState || document.getElementById('cfUnwiredSellerStudio')) return;

  const store = readUnwiredStore();
  const active = isUnwiredSellerActive(user.email);
  const myProfiles = store.profiles.filter(p => p.email.toLowerCase() === user.email .toLowerCase());
  const myListings = store.listings.filter(l => l.sellerContact.toLowerCase() === user.email .toLowerCase());

  const host = document.createElement('section');
  host.id = 'cfUnwiredSellerStudio';
  host.className = 'cf-unwired-banner';

  const statusText = active
    ? `Seller registration is active in this browser (${myProfiles.length} studio profile, ${myListings.length} listing${myListings.length === 1 ? '' : 's'} shown live on website without DB connection).`
    : 'Register as a seller here without DB waiting: your uploaded photos, studio bio, and listings display immediately across Home, Makers, and Marketplace in this browser.';

  host.innerHTML = `
    <div class="cf-unwired-head">
      <strong>Instant Seller Registration &amp; Display</strong>
      <span class="cf-unwired-badge">Unwired DB Preview</span>
    </div>
    <p>${escapeHtml(statusText)}</p>
    ${!active ? `
      <form class="cf-unwired-quick-form" id="cfUnwiredQuickSellerForm">
        <label>Studio headline
          <input id="cfUnwiredTitle" type="text" maxlength="80" value="Independent Craft Maker" placeholder="E.g. Custom Calligraphy &amp; Sketch Artist" required>
        </label>
        <label>Short seller bio
          <textarea id="cfUnwiredBio" rows="2" maxlength="400" placeholder="Describe what you make or sell" required>${escapeHtml(user.bio || '')}</textarea>
        </label>
        <label>Instant portfolio photos (optional — up to 6 photos displayed immediately)
          <input id="cfUnwiredPhotos" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif">
        </label>
        <div class="cf-unwired-actions">
          <button type="submit" class="cf-unwired-btn is-primary">Register as Seller &amp; Display Instantly</button>
        </div>
      </form>
    ` : `
      <div class="cf-unwired-actions">
        <a class="cf-unwired-btn is-primary" href="create-profile.html">Edit / Upload Maker Portfolio</a>
        <a class="cf-unwired-btn is-primary" href="sell-item.html">+ Upload Listing Photo</a>
        <a class="cf-unwired-btn" href="profiles.html">View Live on Makers →</a>
        <a class="cf-unwired-btn" href="marketplace.html">View Live on Marketplace →</a>
        <button type="button" class="cf-unwired-btn is-danger" id="cfUnwiredClearBtn">Clear Unwired Preview</button>
      </div>
    `}
    <div id="cfUnwiredFeedback" class="cf-unwired-notice-bar" hidden></div>
  `;

  const anchor = document.getElementById('requests') || loggedInState.firstElementChild;
  if (anchor) anchor.before(host);

  const quickForm = document.getElementById('cfUnwiredQuickSellerForm')                          ;
  if (quickForm) {
    quickForm.onsubmit = async event => {
      event.preventDefault();
      const titleInput = document.getElementById('cfUnwiredTitle')                    ;
      const bioInput = document.getElementById('cfUnwiredBio')                       ;
      const photoInput = document.getElementById('cfUnwiredPhotos')                    ;
      const submitBtn = quickForm.querySelector('button[type="submit"]')                            ;
      if (submitBtn) submitBtn.disabled = true;
      const files = Array.from(photoInput?.files || []);
      const res = await registerUnwiredSeller({
        title: titleInput?.value,
        bio: bioInput?.value,
        files,
      });
      if (!res.ok) {
        const msg = document.getElementById('cfUnwiredFeedback');
        if (msg) { msg.hidden = false; msg.textContent = res.error || 'Could not activate preview.'; }
        if (submitBtn) submitBtn.disabled = false;
        return;
      }
      location.reload();
    };
  }

  const clearBtn = document.getElementById('cfUnwiredClearBtn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      clearUnwiredStore();
      location.reload();
    });
  }

  if (active) {
    const creatorEditor = document.getElementById('creatorEditor');
    const newListing = document.getElementById('newListing');
    const sellerListings = document.getElementById('sellerListings');
    const portfolioSection = document.getElementById('portfolioSection');
    if (creatorEditor) creatorEditor.hidden = false;
    if (newListing) newListing.hidden = false;
    if (sellerListings) sellerListings.hidden = false;
    if (portfolioSection) portfolioSection.hidden = false;
    const roleBadge = document.getElementById('userRoleBadge');
    if (roleBadge && !roleBadge.textContent?.includes('Seller')) {
      roleBadge.textContent = (roleBadge.textContent || 'Buyer') + ' + Seller (Unwired)';
    }
    const statusBadge = document.getElementById('userStatusBadge');
    if (statusBadge && user.reviewStatus !== 'approved') {
      statusBadge.hidden = false;
      statusBadge.className = 'status-badge-pill pending';
      statusBadge.textContent = 'Unwired Seller Active';
    }
  }
}

function mountCreateProfileUnwired()       {
  const user = getAuthenticatedUser();
  const form = document.getElementById('createProfileForm')                          ;
  if (!user || !user.email || !form || document.getElementById('cfUnwiredProfileBanner')) return;

  const isDbApprovedSeller = Boolean(user.roles?.includes('seller') && user.reviewStatus === 'approved');
  const banner = buildUnwiredBanner(
    'Instant Maker Showcase (Unwired DB Mode)',
    isDbApprovedSeller
      ? 'You can submit to the database as usual, or click "Publish Instantly (Unwired DB)" to preview your uploaded portfolio immediately without touching the database.'
      : 'You are authentically logged in. Publishing here activates your seller profile locally and displays your uploaded photos & info immediately on Makers and Home without connecting to the DB.'
  );
  banner.id = 'cfUnwiredProfileBanner';
  form.before(banner);

  const submitBtn = document.getElementById('submitBtn')                            ;
  const runInstantPublish = async () => {
    document.querySelectorAll('.has-error').forEach(el => el.classList.remove('has-error'));
    let isValid = true;
    ['fullName', 'creativeTitle', 'email', 'bio', 'story'].forEach(id => {
      const el = document.getElementById(id)                                                 ;
      if (!el || !el.value.trim()) {
        el?.parentElement?.classList.add('has-error');
        isValid = false;
      }
    });
    if (!isValid) {
      document.querySelector('.has-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const pMin = Number((document.getElementById('priceMin')                           )?.value || 199);
    const rawMax = (document.getElementById('priceMax')                           )?.value;
    const pMax = rawMax ? Number(rawMax) : pMin;
    if (!Number.isFinite(pMin) || pMin < 1 || !Number.isFinite(pMax) || pMax < pMin) {
      alert('Check minimum and maximum budget values.');
      return;
    }

    const roles           = [];
    document.querySelectorAll('#rolesCheckboxes input:checked').forEach(cb => {
      roles.push((cb                    ).value);
    });
    const hobbiesRaw = (document.getElementById('hobbies')                           )?.value || '';
    const hobbies = hobbiesRaw.split(',').map(s => s.trim()).filter(Boolean);

    const gallery                                        = [];
    const galleryImgs = Array.from(document.querySelectorAll('.gallery-upload'));
    for (let i = 0; i < galleryImgs.length; i++) {
      const img = galleryImgs[i].parentElement?.querySelector('img');
      const rawSrc = img?.getAttribute('src') || '';
      if (rawSrc && (rawSrc.startsWith('data:') || rawSrc.startsWith('/media/') || rawSrc.startsWith('assets/'))) {
        gallery.push({
          title: 'Work ' + (i + 1),
          src: await compressPreviewImage(rawSrc),
        });
      }
    }

    const avatarSrcRaw = document.getElementById('profilePhotoPreview')?.getAttribute('src') || '';
    const avatarSrc = avatarSrcRaw ? await compressPreviewImage(avatarSrcRaw, 540) : (gallery[0]?.src || '');
    const email = (document.getElementById('email')                    ).value.trim() || user.email ;
    const name = (document.getElementById('fullName')                    ).value.trim() || user.name || 'Creator';
    const title = (document.getElementById('creativeTitle')                    ).value.trim();
    const bio = (document.getElementById('bio')                       ).value.trim();
    const story = (document.getElementById('story')                       ).value.trim();
    const college = (document.getElementById('collegeName')                           )?.value.trim() || '';
    const locationName = (document.getElementById('locationName')                           )?.value.trim() || college || 'Campus studio';

    const profile                       = {
      id: 'unwired_p_' + Date.now(),
      name,
      title,
      image: avatarSrc,
      bio,
      story,
      email,
      college,
      branch: (document.getElementById('branch')                           )?.value.trim() || '',
      year: (document.getElementById('year')                            )?.value || '',
      roles: roles.length ? roles : ['seller'],
      hobbies: hobbies.length ? hobbies : [title],
      gallery,
      priceRange: { min: Math.round(pMin), max: Math.round(pMax), defaultValue: Math.round(pMin), step: 50 },
      negotiable: Boolean((document.getElementById('negotiable')                           )?.checked),
      location: locationName,
      unwiredPreview: true,
      createdAt: new Date().toISOString(),
    };

    const store = readUnwiredStore();
    const sellerIdx = store.sellers.findIndex(s => s.email.toLowerCase() === email.toLowerCase());
    const sellerEntry                       = {
      email,
      name,
      title,
      bio,
      college,
      portfolioImages: gallery.map(g => g.src),
      activatedAt: new Date().toISOString(),
    };
    if (sellerIdx >= 0) store.sellers[sellerIdx] = sellerEntry;
    else store.sellers.unshift(sellerEntry);

    const profIdx = store.profiles.findIndex(p => p.email.toLowerCase() === email.toLowerCase());
    if (profIdx >= 0) store.profiles[profIdx] = profile;
    else store.profiles.unshift(profile);

    if (!writeUnwiredStore(store)) {
      alert('Selected images exceed browser localStorage space. Use smaller photos.');
      return;
    }
    hydrateUnwiredIntoState(true);
    const toast = document.getElementById('successToast');
    if (toast) {
      toast.textContent = 'Published live on website (Unwired DB preview)!';
      toast.classList.add('show');
    }
    setTimeout(() => { window.location.href = 'profiles.html?maker=' + encodeURIComponent(profile.id); }, 950);
  };

  if (!isDbApprovedSeller) {
    if (submitBtn) submitBtn.textContent = 'Publish Profile Instantly (Unwired DB)';
    form.addEventListener('submit', async e => {
      e.preventDefault();
      e.stopImmediatePropagation();
      await runInstantPublish();
    }, true);
  } else if (submitBtn) {
    const row = document.createElement('div');
    row.className = 'cf-unwired-submit-row';
    const altBtn = document.createElement('button');
    altBtn.type = 'button';
    altBtn.className = 'cf-unwired-btn';
    altBtn.textContent = 'Instant Preview Only (Skip DB / Unwired)';
    altBtn.onclick = runInstantPublish;
    submitBtn.after(row);
    row.append(submitBtn, altBtn);
  }
}

function mountSellItemUnwired()       {
  const user = getAuthenticatedUser();
  const form = document.getElementById('sellItemForm')                          ;
  if (!user || !user.email || !form || document.getElementById('cfUnwiredListingBanner')) return;

  const isDbApprovedSeller = Boolean(user.roles?.includes('seller') && user.reviewStatus === 'approved');
  const banner = buildUnwiredBanner(
    'Instant Item & Photo Showcase (Unwired DB Mode)',
    isDbApprovedSeller
      ? 'Publish to the SQLite backend normally, or click "Instant Preview Only (Unwired DB)" to display your item immediately in this browser without DB persistence.'
      : 'You are authentically logged in. Submitting this item activates your local seller status and displays your uploaded photos & info immediately on Marketplace and Home (DB unwired).'
  );
  banner.id = 'cfUnwiredListingBanner';
  form.before(banner);

  const submitBtn = document.getElementById('submitBtn')                            ;
  const runInstantListing = async () => {
    document.querySelectorAll('.has-error').forEach(el => el.classList.remove('has-error'));
    let isValid = true;
    ['itemName', 'category', 'size', 'condition', 'description', 'sellerName', 'contactEmail'].forEach(id => {
      const el = document.getElementById(id)                                                                     ;
      if (!el || !el.value.trim()) {
        el?.parentElement?.classList.add('has-error');
        isValid = false;
      }
    });

    const listingType = document.querySelector('input[name="listingType"]:checked')                           ;
    if (!listingType) {
      const err = document.getElementById('listingTypeError');
      if (err) err.style.display = 'block';
      isValid = false;
    } else {
      if (['Sell Only', 'Both'].includes(listingType.value)) {
        const pb = document.getElementById('priceBuy')                           ;
        if (!pb?.value) { pb?.parentElement?.classList.add('has-error'); isValid = false; }
      }
      if (['Rent Only', 'Both'].includes(listingType.value)) {
        const pr = document.getElementById('priceRent')                           ;
        if (!pr?.value) { pr?.parentElement?.classList.add('has-error'); isValid = false; }
      }
    }

    const img0 = document.querySelector('#photoBox0 img')                           ;
    const rawMain = img0?.getAttribute('src') || '';
    if (!rawMain) {
      const pErr = document.getElementById('photoError');
      if (pErr) pErr.style.display = 'block';
      isValid = false;
    }

    if (!isValid || !listingType) {
      document.querySelector('.has-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const bPrice = (document.getElementById('priceBuy')                           )?.value || '';
    const rPrice = (document.getElementById('priceRent')                           )?.value || '';
    let priceStr = '';
    let altStr = '';
    if (listingType.value === 'Sell Only') priceStr = 'Buy at ₹' + bPrice;
    else if (listingType.value === 'Rent Only') priceStr = 'Rent at ₹' + rPrice + ' per day';
    else { priceStr = 'Buy at ₹' + bPrice; altStr = 'Rent at ₹' + rPrice + ' per day'; }

    const img1 = document.querySelector('#photoBox1 img')                           ;
    const rawAlt = img1?.getAttribute('src') || '';
    const mainCompressed = await compressPreviewImage(rawMain);
    const altCompressed = rawAlt ? await compressPreviewImage(rawAlt) : null;

    const sellerName = (document.getElementById('sellerName')                    ).value.trim() || user.name || 'Seller';
    const contactEmail = (document.getElementById('contactEmail')                    ).value.trim() || user.email ;

    const item                       = {
      id: 'unwired_lst_' + Date.now(),
      name: (document.getElementById('itemName')                    ).value.trim(),
      image: mainCompressed,
      alternateImage: altCompressed,
      imageApproved: true,
      description: (document.getElementById('description')                       ).value.trim(),
      price: priceStr,
      alternate: altStr,
      seller: sellerName,
      sellerYear: (document.getElementById('sellerYear')                            )?.value || '',
      sellerContact: contactEmail,
      size: (document.getElementById('size')                     ).value,
      condition: (document.getElementById('condition')                     ).value,
      negotiable: Boolean((document.getElementById('negotiable')                           )?.checked),
      listingType: listingType.value,
      category: (document.getElementById('category')                     ).value,
      type: 'apparel',
      buyPrice: listingType.value === 'Rent Only' ? null : (bPrice ? Number(bPrice) : null),
      rentPrice: listingType.value === 'Sell Only' ? null : (rPrice ? Number(rPrice) : null),
      location: (document.getElementById('listingLocation')                           )?.value.trim() || '',
      isUserListing: true,
      listedAt: new Date().toISOString(),
      unwiredPreview: true,
    };

    const store = readUnwiredStore();
    if (!store.sellers.some(s => s.email.toLowerCase() === contactEmail.toLowerCase())) {
      store.sellers.unshift({
        email: contactEmail,
        name: sellerName,
        bio: 'Active seller preview (DB unwired).',
        college: user.college || 'Campus studio',
        portfolioImages: [mainCompressed],
        activatedAt: new Date().toISOString(),
      });
    }
    store.listings.unshift(item);

    if (!writeUnwiredStore(store)) {
      alert('Uploaded photos exceed browser localStorage limit. Try slightly smaller photos.');
      return;
    }
    hydrateUnwiredIntoState(true);
    const toast = document.getElementById('successToast');
    if (toast) {
      toast.textContent = 'Displayed live on website (Unwired DB preview)!';
      toast.classList.add('show');
    }
    setTimeout(() => { window.location.href = 'marketplace.html'; }, 950);
  };

  if (!isDbApprovedSeller) {
    if (submitBtn) submitBtn.textContent = 'List Item Instantly (Unwired DB)';
    form.addEventListener('submit', async e => {
      e.preventDefault();
      e.stopImmediatePropagation();
      await runInstantListing();
    }, true);
  } else if (submitBtn) {
    const row = document.createElement('div');
    row.className = 'cf-unwired-submit-row';
    const altBtn = document.createElement('button');
    altBtn.type = 'button';
    altBtn.className = 'cf-unwired-btn';
    altBtn.textContent = 'Instant Preview Only (Skip DB / Unwired)';
    altBtn.onclick = runInstantListing;
    submitBtn.after(row);
    row.append(submitBtn, altBtn);
  }
}

export function initUnwiredSellerUI()       {
  hydrateUnwiredIntoState(false);
  const page = document.body?.dataset?.page;
  if (page === 'my-profile') mountMyProfileUnwired();
  if (page === 'create-profile') mountCreateProfileUnwired();
  if (page === 'sell-item') mountSellItemUnwired();
}
