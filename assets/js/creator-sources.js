'use strict';
(async function(){
  const section=document.querySelector('#creatorSources');
  const tools=section.querySelector('.source-tools');
  const count=section.querySelector('[role=status]');
  const list=section.querySelector('.source-list');
  const search=tools.querySelector('input');
  const category=tools.querySelector('select');
  const domains=new Map(window.CFSkills.domains.map(d=>[d.name,d]));
  let entries;
  try{
    const response=await fetch('/api/creator-sources',{credentials:'omit'});
    if(!response.ok)throw Error();
    entries=await response.json();
  }catch{
    count.textContent='The directory is temporarily unavailable. Please try again later.';
    return;
  }
  for(const d of domains.values())category.add(new Option(d.label,d.name));
  function render(){
    const query=search.value.trim().toLowerCase();
    const matches=entries.filter(e=>(!category.value||category.value===e.domain)&&
      [e.name,e.profession,e.domain,domains.get(e.domain).label].some(s=>s.toLowerCase().includes(query)));
    count.textContent=matches.length ? matches.length+' of '+entries.length+' creators' : 'No matches. Try another name or reset the filters.';
    list.replaceChildren(...matches.map(entry=>{
      const link=document.createElement('a');
      link.href=entry.url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      const domain=domains.get(entry.domain);
      const icon=document.createElement('img');
      icon.src='/assets/icons/skills/'+domain.id+'.svg';
      icon.alt='';
      const details=document.createElement('span');
      const name=document.createElement('strong');
      name.textContent=entry.name;
      const source=document.createElement('small');
      source.textContent=new URL(entry.url).hostname.replace(/^www\./,'')+' ↗';
      details.append(name,entry.profession,source);
      link.append(icon,details);
      return link;
    }));
  }
  tools.hidden=false;
  search.oninput=category.onchange=render;
  tools.querySelector('button').onclick=()=>{
    search.value=category.value='';
    render();
    search.focus();
  };
  render();
})();

// Keep the fragment aligned as studio panels above it load, until user interaction.
if(location.hash==='#creatorSources'){
  const target=document.getElementById('creatorSources');
  const events=['pointerdown','touchstart','wheel','keydown','hashchange'];
  const observer=new ResizeObserver(()=>{
    if(location.hash==='#creatorSources')target.scrollIntoView({behavior:'instant'});
  });
  function stop(){
    observer.disconnect();
    events.forEach(event=>window.removeEventListener(event,stop));
  }
  observer.observe(target.parentElement);
  events.forEach(event=>window.addEventListener(event,stop,{passive:true}));
  setTimeout(stop,3000);
}
