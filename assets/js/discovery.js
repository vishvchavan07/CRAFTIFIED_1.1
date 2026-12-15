'use strict';
(()=>{
  if(!KKState.staff)return;
  const host=document.getElementById('sectionDiscovery');
  const endpoint='/api/admin/creator-discovery';
  const statusNames={unreviewed:'Not reviewed',checking:'In review',reviewed:'Source reviewed',hold:'On hold'};
  const esc=KKApi.escape;
  let sequence=0;
  function clear(){sequence++;host.replaceChildren();}
  window.addEventListener('pagehide',clear);
  window.addEventListener('pageshow',e=>{if(e.persisted&&host.classList.contains('active'))open();});
  document.addEventListener('visibilitychange',async()=>{
    if(!host.classList.contains('active'))return;
    if(document.hidden){host.inert=true;host.style.visibility='hidden';return;}
    const key=sequence;
    try{
      const response=await fetch(endpoint,{method:'HEAD',cache:'no-store'});
      if(!response.ok)throw Error();
    }catch{if(key===sequence)clear();}
    if(document.hidden)return;
    host.inert=false;host.style.visibility='';
    if(!host.childElementCount&&host.classList.contains('active'))open();
  });
  async function open(){
    const key=++sequence;
    host.inert=false;host.style.visibility='';
    host.textContent='Loading private research…';
    try{
      const response=await fetch(endpoint,{cache:'no-store'});
      if(!response.ok)throw Error();
      const rows=await response.json();
      if(key===sequence)render(rows);
    }catch{
      if(key!==sequence)return;
      host.innerHTML='<p role="alert">Research unavailable. Check the private import or sign in as staff again.</p><button type="button">Retry</button>';
      host.querySelector('button').onclick=open;
    }
  }
  window.showDiscovery=active=>{if(active)open();else clear();};
  function render(rows){
    const sorted=field=>[...new Set(rows.map(r=>r[field]))].sort();
    const options=items=>items.map(v=>'<option>'+esc(v)+'</option>').join('');
    const statuses=Object.entries(statusNames).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('');
    const flags=r=>[r.match_note.includes('confirm exact role')?'Check specialty':'',r.match_note.includes('confirm current')?'Check location':''].filter(Boolean);
    host.innerHTML=`
      <div class="research-heading"><div><small>Private research</small><h2>Creator discovery</h2></div>
        <p>Research only. No accounts, bookings or payments.</p></div>
      <div class="research-stats"><span><b>${rows.length}</b> Candidates</span>
        <span><b>${rows.filter(r=>flags(r).length).length}</b> Flagged by source</span>
        <span><b>${rows.filter(r=>r.consent_status==='not_obtained').length}</b> Without consent</span></div>
      <div class="research-filters">
        <input type="search" placeholder="Name, role or expertise" aria-label="Search candidates">
        <select aria-label="Domain"><option value="">All domains</option>${options(sorted('domain'))}</select>
        <select aria-label="Reported location"><option value="">All locations</option>${options(sorted('reported_location'))}</select>
        <select aria-label="Review status"><option value="">All reviews</option>${statuses}</select>
        <label><input type="checkbox"> Flagged only</label>
      </div>
      <div class="research-grid"><div><p role="status"></p><div class="research-list"></div></div>
      <div class="research-detail" tabindex="-1"></div></div>`;
    const $=s=>host.querySelector(s);
    const [query,domain,location,review,flagged]=host.querySelectorAll('.research-filters input,.research-filters select');
    const detail=$('.research-detail'),list=$('.research-list');
    const back=document.createElement('button');
    back.className='research-back';
    back.textContent='← Back to results';
    back.onclick=()=>{(list.querySelector('[aria-pressed=true]')||query).focus();list.scrollIntoView({block:'center'});};
    let selected,dirty=false;
    function show(r){
      selected=r;
      dirty=false;
      if(!r){detail.replaceChildren();return;}
      const link=new URL(r.public_source_url);
      detail.innerHTML=`
        <small>Internal only · ${esc(r.candidate_id)}</small>
        <h3>${esc(r.display_name)}</h3>
        <p>${esc(r.profession)} · ${esc(r.domain)}</p>
        <p>Reported location · ${esc(r.reported_location)}</p>
        <p class="research-flag">${esc(flags(r).join(' · ')||'Source review required')}</p>
        <a target="_blank" rel="noopener noreferrer" href="${esc(link.href)}">Review source on ${esc(link.hostname)} ↗</a>
        <p>${esc(r.expertise.join(' · '))}</p>
        <p>Unverified description. No contact or consent recorded. Pricing unknown.</p>
        <details><summary>Onboarding suggestions</summary>
          <p>Suggestions only. The creator has not confirmed these services.</p>
          <b>Possible services</b><p>${esc(r.suggested_service_categories.join(' · '))}</p>
          <b>Portfolio prompts</b><p>${esc(r.suggested_portfolio_requirements.join(' · '))}</p>
        </details>
        <form><label>Review status<select>${statuses}</select></label>
        <label>Private review note<textarea maxlength="1000" rows="3" placeholder="What needs confirmation?"></textarea></label>
        <button class="cf-primary">Save review</button> <span role="status"></span></form>`;
      detail.prepend(back);
      const form=detail.querySelector('form');
      const [state,note,save]=form.elements;
      state.value=r.review.status;note.value=r.review.note;
      form.oninput=()=>{dirty=true;form.querySelector('span').textContent='Unsaved';};
      form.onsubmit=async e=>{
        e.preventDefault();
        note.disabled=state.disabled=save.disabled=true;
        const result=await KKApi.post('admin/creator-discovery',{id:r.candidate_id,status:state.value,note:note.value,revision:r.review.revision||0});
        note.disabled=state.disabled=save.disabled=false;
        if(!result||!host.contains(form))return;
        r.review=result;dirty=false;
        form.querySelector('span').textContent='Saved';
        filter();
      };
    }
    function filter(){
      const term=query.value.toLowerCase().trim();
      const matches=rows.filter(r=>(!domain.value||domain.value===r.domain)&&(!location.value||location.value===r.reported_location)&&
        (!review.value||review.value===r.review.status)&&(!flagged.checked||flags(r).length)&&
        [r.display_name,r.profession,...r.expertise].join(' ').toLowerCase().includes(term));
      $('[role=status]').textContent=matches.length+' of '+rows.length+' candidates';
      if(!matches.includes(selected)&&!dirty)show(matches[0]);
      list.replaceChildren(...matches.map(r=>{
        const button=document.createElement('button');
        button.setAttribute('aria-pressed',String(selected===r));
        button.innerHTML='<b>'+esc(r.display_name)+'</b><span>'+esc(r.profession)+'</span><small>'+statusNames[r.review.status]+(flags(r).length?' · Flagged':'')+'</small>';
        button.onclick=()=>{
          if(dirty&&!confirm('Discard unsaved review changes?'))return;
          show(r);
          for(const item of list.children)item.setAttribute('aria-pressed',String(item===button));
          if(innerWidth<=850){detail.focus();detail.scrollIntoView({block:'start'});}
        };
        return button;
      }));
    }
    $('.research-filters').oninput=filter;
    filter();
  }
})();
