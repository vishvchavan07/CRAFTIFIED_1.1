'use strict';
window.KKState=JSON.parse(document.getElementById('kk-state').textContent);
window.KKApi={
 async post(route,body={}) {
   try {
     const response=await fetch('/api/'+route,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
     const result=await response.json();
     if(!response.ok) throw new Error(result.error||'Request failed.');
     return result;
   } catch(error){alert(error.message);return null;}
 },
 signIn() { location.assign('login.html?redirect='+encodeURIComponent(location.pathname+location.search)); },
 async book(kind,key,budget=''){
   if(!KKState.kk_current_user)return this.signIn();
   const result=await this.post('bookings',{kind,key,budget});
   if(result)location.assign('my-profile.html#requests');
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
    if(!account||!account.roles.includes('seller')||account.reviewStatus!=='approved'){
      const info=document.createElement('p');info.className='profile-section-card';
      info.textContent=account?'An approved seller account is required to publish. ':'Log in with an approved seller account to publish. ';
      const link=document.createElement('a');link.textContent=account?'View my account':'Log in';
      link.href=account?'my-profile.html':'login.html?redirect='+encodeURIComponent(location.pathname);
      info.append(link);form.before(info);form.hidden=true;form.style.display='none';
    }else{
      for(const [field,value] of Object.entries({sellerName:account.name,contactEmail:account.email,email:account.email})){
        const input=form.querySelector('#'+field);if(input){input.value=value;input.readOnly=true;}
      }
    }
  }
});
