/**
 * assets/js/branding.js
 * Craftified — Live branding (logo / favicon / site name) from localStorage
 *
 * Runs immediately in <head> before page render to avoid FOUC.
 * Reads: localStorage.kk_branding = { logoUrl, faviconUrl, siteName }
 *
 * Targets:
 *   • img[data-kk-logo]   — all nav + footer logos
 *   • link[rel="icon"]    — favicon
 *   • document.title      — replaces "Craftified" with siteName if set
 *
 * When backend is live:
 *   Fetch GET /api/admin/config/branding and call KKBranding.apply(data).
 */
(function() {
  'use strict';

  ['pageswap', 'pagereveal'].forEach(function(ev) {
    window.addEventListener(ev, function(e) {
      if (e.viewTransition) {
        if (ev === 'pagereveal') window.__cfRevealPending = true;
        e.viewTransition.ready && e.viewTransition.ready.catch(function(){});
        e.viewTransition.updateCallbackDone && e.viewTransition.updateCallbackDone.catch(function(){});
        if (e.viewTransition.finished) {
          e.viewTransition.finished.catch(function(){}).finally(function(){
            if (ev === 'pagereveal') window.__cfRevealPending = false;
          });
        } else if (ev === 'pagereveal') {
          window.__cfRevealPending = false;
        }
      }
    });
  });

  var DEFAULT_LOGO = 'assets/images/craftified-wordmark.png';
  var DEFAULT_NAME = 'CRAFTIFIED';

  let originalTitle;
  function apply(b) {
    if (!b) return;
    // Logo swap — runs after DOM is ready
    function swapLogos() {
      var els = document.querySelectorAll('[data-kk-logo], .nav-brand img, .footer-logo-row img');
      for (var i = 0; i < els.length; i++) {
        els[i].src = b.logoUrl || DEFAULT_LOGO;
      }
    }

    // Favicon swap
    if (b.faviconUrl) {
      var link = document.querySelector('link[rel="icon"]') || document.querySelector('link[rel="shortcut icon"]');
      if (link) link.href = b.faviconUrl;
    }

    // Title swap
    originalTitle ??= document.title;
    document.title=originalTitle.replace(DEFAULT_NAME,()=>b.siteName||DEFAULT_NAME);

    // Logos need DOM — swap now or wait
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', swapLogos);
    } else {
      swapLogos();
    }
  }

  document.addEventListener('DOMContentLoaded',()=>apply(KKState.kk_branding));
  window.KKBranding={
    apply,
    get:()=>KKState.kk_branding,
    async save(data){
      const next=await KKApi.post('admin/branding',{...KKState.kk_branding,...data});
      if(next){KKState.kk_branding=next;apply(next);}
      return next;
    },
    reset:()=>KKApi.post('admin/branding',{}),
    DEFAULT_LOGO: DEFAULT_LOGO,
    DEFAULT_NAME: DEFAULT_NAME
  };
})();
