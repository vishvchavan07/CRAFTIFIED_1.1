'use strict';
(()=>{
  const page=location.pathname.split('/').pop()||'index.html';
  if(!['index.html','profiles.html','marketplace.html','my-profile.html','admin.html'].includes(page))return;
  let busy=false,unloading=false,controller=null;
  const blocked=()=>unloading||document.hidden||document.querySelector('dialog[open]')||
    (page==='my-profile.html'&&(document.querySelector('#editBioInput')?.offsetHeight||document.querySelector('#artworkFileInput')?.files.length));
  async function refresh(){
    if(busy||blocked())return;
    busy=true;
    controller=new AbortController();
    try{
      const response=await fetch('/api/live?'+new URLSearchParams({page,revision:KKState.revision}),{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
      if(!response.ok||response.status===204)return;
      const next=await response.json();
      if(blocked()||next.kk_user_email!==KKState.kk_user_email||next.staff!==KKState.staff)return;
      const changed=k=>JSON.stringify(next[k])!==JSON.stringify(KKState[k]);
      if(page==='my-profile.html'){
        const mine=state=>state.kk_user_listings.filter(i=>i.sellerContact===state.kk_user_email);
        if(changed('kk_update')||changed('kk_current_user')||JSON.stringify(mine(next))!==JSON.stringify(mine(KKState))){
          location.reload();return;
        }
      }
      const makers=changed('kk_users')||changed('kk_user_profiles');
      const listings=changed('kk_user_listings')||changed('kk_boosts');
      Object.assign(KKState,next);
      if(page==='admin.html'&&next.staff){
        renderQueue();renderUsers();renderStats();renderLog();renderSafety();renderBoosts();
      }else if(makers||listings){
        document.dispatchEvent(new CustomEvent('cf:live',{detail:{makers,listings}}));
      }
    }catch(error){if(!(error instanceof TypeError||error.name==='TimeoutError'||error.name==='AbortError'))console.error(error);}
    finally{controller=null;busy=false;}
  }
  const stopPending=()=>{unloading=true;controller?.abort();};
  window.addEventListener('beforeunload',stopPending);
  window.addEventListener('pagehide',stopPending);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',()=>{unloading=false;refresh();});
  setInterval(refresh,3000);
})();
