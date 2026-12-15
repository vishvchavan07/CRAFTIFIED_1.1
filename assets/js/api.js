'use strict';
window.KKState=JSON.parse(document.getElementById('kk-state').textContent);
(function hydrateUnwiredClientPreview(){
  try{
    const raw=localStorage.getItem('kk_unwired_seller_preview_v1');
    if(!raw)return;
    const store=JSON.parse(raw);
    if(!store||typeof store!=='object')return;
    KKState.kk_users=Array.isArray(KKState.kk_users)?KKState.kk_users:[];
    KKState.kk_user_profiles=Array.isArray(KKState.kk_user_profiles)?KKState.kk_user_profiles:[];
    KKState.kk_user_listings=Array.isArray(KKState.kk_user_listings)?KKState.kk_user_listings:[];
    for(const seller of (store.sellers||[])){
      if(!seller?.email)continue;
      const existing=KKState.kk_users.find(u=>u.email?.toLowerCase()===seller.email.toLowerCase());
      if(existing){
        existing.roles=Array.from(new Set([...(existing.roles||['buyer']),'seller']));
        if(!existing.bio&&seller.bio)existing.bio=seller.bio;
        if(seller.portfolioImages?.length&&(!existing.portfolioImages||!existing.portfolioImages.length))existing.portfolioImages=[...seller.portfolioImages];
      }else{
        KKState.kk_users.unshift({
          _id:'unwired_'+seller.email.replace(/[^a-z0-9]/gi,''),
          email:seller.email,fullName:seller.name,name:seller.name,
          college:seller.college||'Unwired Studio Preview',
          bio:seller.bio||'Seller showcase (Unwired DB preview)',
          roles:['buyer','seller'],reviewStatus:'approved',verifiedBadge:false,
          portfolioImages:[...(seller.portfolioImages||[])]
        });
      }
    }
    for(const prof of (store.profiles||[])){
      if(!prof?.email)continue;
      const idx=KKState.kk_user_profiles.findIndex(p=>p.email?.toLowerCase()===prof.email.toLowerCase()||p.id===prof.id);
      if(idx>=0)KKState.kk_user_profiles[idx]=prof; else KKState.kk_user_profiles.unshift(prof);
    }
    for(const lst of (store.listings||[])){
      if(!lst?.id)continue;
      const idx=KKState.kk_user_listings.findIndex(i=>i.id===lst.id);
      if(idx>=0)KKState.kk_user_listings[idx]=lst; else KKState.kk_user_listings.unshift(lst);
    }
  }catch{}
})();
window.KKApi={
 async postResult(route,body={}) {
   try {
     const response=await fetch('/api/'+route,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
     const text=await response.text();
     let result={};
     try { result=text?JSON.parse(text):{}; }
     catch { result={error:response.status===413?'Uploaded files are too large. Choose smaller images.':'Request failed ('+response.status+').'}; }
     if(!response.ok) return {ok:false,status:response.status,error:result.error||'Request failed.'};
     return {ok:true,status:response.status,data:result};
   } catch(error){return {ok:false,status:0,error:error.message||'Network request failed.'};}
 },
 async post(route,body={}) {
   const res=await this.postResult(route,body);
   if(!res.ok){alert(res.error);return null;}
   return res.data;
 },
 signIn() { location.assign('login.html?redirect='+encodeURIComponent(location.pathname+location.search)); },
 async book(kind,key,budget='',details={}){
   if(!KKState.kk_current_user)return this.signIn();
   const result=await this.post('bookings',{...details,kind,key,budget});
   if(result){
     // The next page can animate the receipt without delaying the redirect.
     try { sessionStorage.setItem('cf-request-receipt', String(Date.now())); } catch {}
     location.assign('my-profile.html#requests');
   }
 }
};
KKApi.escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

document.addEventListener('DOMContentLoaded',()=>{
  function updateNavbarAuth() {
    const isLoggedIn = KKState.kk_user_logged_in === 'true';
    const email = KKState.kk_user_email || '';
    const user = KKState.kk_current_user;
    let points = 50;
    if (window.KKPoints) {
      points = window.KKPoints.getBalance(email);
    } else if (user?.pointsBalance !== undefined) {
      points = user.pointsBalance;
    }
    
    document.querySelectorAll('.nav-links, .nav-mobile-dropdown').forEach(nav => {
      const loginLink = Array.from(nav.querySelectorAll('a')).find(a => a.getAttribute('href') === 'login.html');
      const signupLink = Array.from(nav.querySelectorAll('a')).find(a => a.getAttribute('href') === 'signup.html' || a.getAttribute('href') === 'create-profile.html' || a.getAttribute('href') === 'my-profile.html');
      
      if (isLoggedIn) {
        // Add or update Points Badge
        let badge = nav.querySelector('.nav-points-badge');
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'nav-points-badge';
          badge.style.cssText = 'background:var(--tag-bg); border:1px solid var(--border); border-radius:8px; padding:4px 10px; font-size:0.8rem; font-weight:700; color:var(--accent); display:inline-flex; align-items:center; gap:4px; margin-right:6px;';
          badge.title = 'CRAFTIFIED Creator Points. Earn by selling, creating listings, and receiving 5-star reviews!';
          nav.insertBefore(badge, loginLink || nav.firstChild);
        }
        badge.innerHTML = `⭐ ${points} Pts`;

        if (loginLink) {
          loginLink.textContent = 'LOG OUT';
          loginLink.removeAttribute('href');
          loginLink.style.cursor = 'pointer';
          loginLink.onclick = async (e) => {
            e.preventDefault();
            if(!await KKApi.post('auth/logout')) return;
            window.location.href = 'index.html';
          };
        }
        if (signupLink) {
          signupLink.textContent = 'MY PROFILE';
          signupLink.setAttribute('href', 'my-profile.html');
        }
      }
    });
  }
  const navbar=document.querySelector('.navbar');
  const links=navbar?.querySelector('.nav-links');
  if(links&&!document.getElementById('navHamburger')){
    const toggle=document.createElement('button');
    toggle.id='navHamburger';toggle.className='nav-hamburger';toggle.textContent='☰';
    toggle.setAttribute('aria-label','Toggle menu');toggle.setAttribute('aria-controls','navMobileDropdown');
    navbar.append(toggle);
    const menu=document.createElement('nav');menu.id='navMobileDropdown';menu.className='nav-mobile-dropdown';
    for(const link of links.querySelectorAll('a'))menu.append(link.cloneNode(true));
    navbar.after(menu);
  }
  updateNavbarAuth();
  const burger = document.getElementById('navHamburger');
  const mobileNav = document.getElementById('navMobileDropdown');
  if (burger && mobileNav) {
    burger.addEventListener('click', () => {
      mobileNav.classList.toggle('open');
      burger.textContent = mobileNav.classList.contains('open') ? '✕' : '☰';
    });
    // Close on outside click
    document.addEventListener('click', (e) => {
      if (!burger.contains(e.target) && !mobileNav.contains(e.target) && mobileNav.classList.contains('open')) {
        mobileNav.classList.remove('open');
        burger.textContent = '☰';
      }
    });
  }


  const account=KKState.kk_current_user;
  const form=document.getElementById('sellItemForm')||document.getElementById('createProfileForm');
  if(form){
    if(!account){
      const info=document.createElement('p');info.className='profile-section-card';
      info.textContent='Log in authentically to register as a seller or publish photos. ';
      const link=document.createElement('a');link.textContent='Log in';
      link.href='login.html?redirect='+encodeURIComponent(location.pathname);
      info.append(link);form.before(info);form.hidden=true;form.style.display='none';
    }else{
      for(const [field,value] of Object.entries({sellerName:account.name,fullName:account.name,contactEmail:account.email,email:account.email})){
        const input=form.querySelector('#'+field);
        if(input){
          if(!input.value)input.value=value||'';
          if(account.roles?.includes('seller')&&account.reviewStatus==='approved')input.readOnly=true;
        }
      }
    }
  }
  if(account||localStorage.getItem('kk_unwired_seller_preview_v1')){
    import('/assets/js/unwired-seller.js').then(m=>m.initUnwiredSellerUI()).catch(()=>{});
  }
});

KKApi.original=file=>new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(reader.error);
  reader.readAsDataURL(file);
});
KKApi.disclosure=()=>document.getElementById('workOrigin')?.value||'unspecified';
KKApi.disclosureField=()=>{
  const label=document.createElement('label');
  label.style.cssText='display:grid;gap:6px;margin:14px 0;min-width:0;font-size:0.9rem;text-transform:none;letter-spacing:normal';
  label.innerHTML='<strong>How did you create these images?</strong><select id="workOrigin" style="width:100%;min-width:0;min-height:44px;border:1px solid var(--border);border-radius:10px;padding:8px;background:var(--card-bg,Canvas);color:inherit;font:inherit"><option value="original">My work, without generative AI</option><option value="assisted">My work, with AI assistance</option><option value="generated">Fully AI-generated</option></select><small>Choose AI assistance if used on any new image. We show this on your portfolio or listing. Fully generated images are ineligible.</small>';
  return label;
};
