'use strict';
// Public vocabulary only. A profession is never evidence of an available seller.
(function(){
  const domains=[
    ['art','Art & Handicrafts','Art & craft','Painter|Sketch Artist|Mandala Artist|Resin Artist|Crochet Artist|Pottery Artist|Calligraphy Artist|Digital Illustrator|Mehendi Artist|Handmade Jewellery Artist|Paper Craft Artist|Sculpture Artist'],
    ['design','Graphic & Digital Design','Design','Graphic Designer|Logo Designer|UI/UX Designer|Poster Designer|Brand Identity Designer|Motion Graphics Designer|3D Artist|Animator|Thumbnail Designer|Presentation Designer'],
    ['photo','Photography & Filmmaking','Photography & film','Photographer|Cinematographer|Photo Editor|Documentary Filmmaker|Videographer|Video Editor|Drone Photographer|Reels Creator|Product Photographer'],
    ['tech','Technology & Programming','Technology','Web Developer|App Developer|Software Developer|AI Developer|Game Developer|WordPress Developer|Data Analyst|Automation Developer'],
    ['writing','Writing & Content','Writing','Content Writer|Poet|Scriptwriter|Copywriter|Blog Writer|Translator|Creative Writer|Social Media Content Creator'],
    ['music','Music & Performing Arts','Music & performance','Singer|Guitarist|Tabla Artist|Music Producer|Voice-over Artist|Dancer|Instrumentalist|Audio Editor'],
    ['mentors','Education & Mentoring','Mentors','Programming Mentor|Photography Mentor|Mathematics Tutor|Art Tutor|Music Tutor|Language Tutor|Public Speaking Mentor'],
    ['fashion','Fashion & Beauty','Fashion & beauty','Custom Clothing Designer|Nail Artist']
  ].map(([id,name,label,roles])=>({id,name,label,roles:roles.split('|')}));
  if(typeof module!=='undefined'&&module.exports){module.exports=domains;return;}
  const aliases={
    'Painter':/\b(paint(ing|ed|er)?|paint & drawing)\b/i,'Sketch Artist':/\bsketch(ing|es)?\b/i,
    'Mandala Artist':/\bmandala\b/i,'Resin Artist':/\bresin\b/i,'Crochet Artist':/\b(crochet|knitting|wool)\b/i,
    'Pottery Artist':/\b(pottery|ceramic|clay)\b/i,'Calligraphy Artist':/\bcalligraphy\b/i,
    'Digital Illustrator':/\b(digital art|illustrat(or|ion)|drawing)\b/i,
    'Handmade Jewellery Artist':/\b(jewellery|jewelry|keychain)\b/i,
    'Graphic Designer':/\bgraphic design\b/i,'Logo Designer':/\blogo(s)?\b/i,
    '3D Artist':/\b3d\b/i,'Animator':/\banimat(ion|or)\b/i,
    'Photographer':/\bphotograph(y|er|s)?\b/i,'Video Editor':/\bvideo edit(ing|or)\b/i,
    'Poet':/\b(poetry|shayari|poem)\b/i,'UI/UX Designer':/\b(ui\/ux|ux design|ui design)\b/i,
    'Web Developer':/\bweb dev(elopment|eloper)?\b/i,'Guitarist':/\bguitar\b/i,
    'Singer':/\b(singing|vocal(s)?|music)\b/i
  };
  function classify(profile){
    const text=[profile.title,...(profile.hobbies||[])].join(' ').toLowerCase();
    const groups=[],tags=[];
    for(const domain of domains){
      const found=domain.roles.filter(role=>text.includes(role.toLowerCase())||aliases[role]?.test(text));
      if(found.length){groups.push(domain.id);tags.push(...found);}
    }
    return {groups,tags};
  }
  function avatar(name){
    const letters=String(name||'').match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)||[];
    const initials=letters.slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase()||'✦';
    return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#f6dbe3"/><text x="50" y="63" text-anchor="middle" fill="#541832" font-family="serif" font-size="40">'+initials+'</text></svg>');
  }
  function tiles(profiles,mentors){
    const root=document.getElementById('skillTiles');
    if(!root)return;
    root.replaceChildren();
    for(const domain of domains){
      const matches=new Set(profiles.filter(p=>classify(p).groups.includes(domain.id)).map(p=>p.id));
      const teaching=domain.id==='mentors'&&mentors.length>0;
      const a=document.createElement('a');
      a.href=teaching?'mentor-booking.html':'profiles.html?domain='+domain.id+'#browseMakers';
      a.className='skill-tile';
      const icon=new Image();icon.alt='';icon.src='/assets/icons/skills/'+domain.id+'.svg';
      const title=document.createElement('strong');title.textContent=domain.label;
      const count=document.createElement('small');
      count.textContent=teaching?'Browse mentors →':!matches.size?'No makers yet →':matches.size+(matches.size===1?' maker':' makers')+' →';
      a.append(icon,title,count);root.append(a);
    }
    root.parentElement.hidden=!root.childElementCount;
  }
  window.CFSkills={domains,classify,avatar,tiles};
  // A broken portrait should never substitute somebody else's photograph.
  document.addEventListener('error',event=>{
    const img=event.target;
    if(!(img instanceof HTMLImageElement)||!img.matches('.mk-avatar,.cf-maker>img,.cp-main')||img.src.startsWith('data:'))return;
    const name=img.closest('.mk-identity,.cf-maker,.cp-layout')?.querySelector('h2,strong')?.textContent;
    img.src=avatar(name);
  },true);
  const picker=document.getElementById('professionPicker');
  if(picker){
    const skills=document.getElementById('hobbies');
    const validateTags=()=>skills.setCustomValidity(skills.value.split(',').filter(t=>t.trim()).length>20?'Use up to 20 skills.':'');
    skills.addEventListener('input',validateTags);
    for(const domain of domains){
      const group=document.createElement('optgroup');group.label=domain.label;
      for(const role of domain.roles)group.append(new Option(role,role));
      picker.append(group);
    }
    picker.onchange=()=>{
      const tags=skills.value.split(',').map(t=>t.trim()).filter(Boolean);
      const tag=picker.value;
      picker.value='';
      if(!tag||tags.some(t=>t.toLowerCase()===tag.toLowerCase()))return;
      if(tags.length>=20){skills.focus();return;}
      skills.value=[...tags,tag].join(', ');
      skills.dispatchEvent(new Event('input',{bubbles:true}));
    };
  }
})();
