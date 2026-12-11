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
    const active = page === href || (href === 'marketplace.html' && ['index.html','listing.html'].includes(page));
    return `<a href="/${href}" class="${label === 'Sell' ? 'cf-sell' : ''}" ${active ? 'aria-current="page"' : ''}>${icon(symbol)}<span>${label === 'Sell' && !mobile ? 'Sell an item' : label}</span></a>`;
  }
  const profile = `<a href="/${account ? 'my-profile' : 'login'}.html">${icon('user-round')}${account ? 'My profile' : 'Log in'}</a>`;
  const customLogo = KKState.kk_branding.logoUrl;
  const logo = customLogo ? `<img class="cf-custom-logo" src="${KKApi.escape(customLogo)}" alt="">` : '';
  const brandLink = `<a class="cf-brand" href="/index.html">${logo}${brand}</a>`;
  document.body.insertAdjacentHTML('afterbegin', `
    <aside class="cf-side">${brandLink}<nav aria-label="Main navigation">${[0,1,3,4,2].map(i=>navLink(routes[i],false)).join('')}</nav>
    <div class="cf-account">${profile}${account ? '<button data-cf-logout>Log out</button>' : '<a href="/signup.html">Create account</a>'}
    <button data-cf-theme aria-label="Toggle dark mode"></button></div></aside>
    <header class="cf-top">${brandLink}<div><button data-cf-theme aria-label="Toggle dark mode"></button>${profile}</div></header>
    <nav class="cf-bottom" aria-label="Mobile navigation">${routes.map(r=>navLink(r,true)).join('')}</nav>`);
  function theme(dark) {
    document.documentElement.dataset.cfMode = dark ? 'dark' : 'light';
    document.querySelectorAll('[data-cf-theme]').forEach(b=>{
      b.innerHTML=icon(dark ? 'sun' : 'moon')+'<span>Appearance</span>';
      b.setAttribute('aria-pressed', String(dark));
    });
  }
  theme(localStorage.getItem('cf-mode') === 'dark');
  document.querySelectorAll('[data-cf-theme]').forEach(b=>b.onclick=()=>{
    const dark=document.documentElement.dataset.cfMode !== 'dark';
    theme(dark);localStorage.setItem('cf-mode',dark ? 'dark' : 'light');
  });
  document.querySelector('[data-cf-logout]')?.addEventListener('click',async()=>{
    if(await KKApi.post('auth/logout')) location.assign('/index.html');
  });
  if(account && !document.querySelector('[data-mobile-logout]')){
    const main=document.querySelector('body[data-page="my-profile"] main');
    if(main){const b=document.createElement('button');b.dataset.mobileLogout='';b.textContent='Log out';b.onclick=()=>document.querySelector('[data-cf-logout]').click();main.append(b);}
  }
})();
