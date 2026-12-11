'use strict';
(() => {
  const form = document.getElementById('sellItemForm');
  const definitions = [
    ['Category', ['category','size']],
    ['Title and description', ['itemName','description','listingLocation']],
    ['Photos', ['mainPhotoInput']],
    ['Condition', ['condition']],
    ['Sale and rental pricing', ['input[name=listingType]', 'priceBuy','priceRent','negotiable']],
    ['Preview and submit', ['sellerName','sellerYear','contactEmail']]
  ];
  const steps = definitions.map(([title,fields])=>{
    const section = document.createElement('section');
    section.className = 'cf-step';
    const heading = document.createElement('h2');
    heading.textContent = title;
    section.append(heading);
    for(const key of fields){
      const input = key.startsWith('input') ? form.querySelector(key) : document.getElementById(key);
      const group = input.closest('.form-group');
      const label = group.querySelector('label');
      if(label && input.id && !label.contains(input)) label.htmlFor = input.id;
      section.append(group);
    }
    form.insertBefore(section,form.firstChild);
    return section;
  });
  form.querySelectorAll('.form-row:empty, hr').forEach(n=>n.remove());
  const status=document.createElement('p');
  status.setAttribute('aria-live','polite');
  form.prepend(status);
  const preview=document.createElement('p');
  steps[5].insertBefore(preview,steps[5].children[1]);
  const submit=form.querySelector('[type=submit]');
  const actions=document.createElement('div');
  actions.className='cf-toolbar';
  actions.innerHTML='<button type="button">Back</button><button type="button" class="cf-primary">Continue</button>';
  form.append(actions);
  const [back,next]=actions.querySelectorAll('button');
  actions.append(submit);
  let current=0;
  function show(index){
    current=index;
    steps.forEach((s,i)=>s.hidden=i!==index);
    status.textContent='Step '+(index+1)+' of '+steps.length;
    back.hidden=index===0;
    next.hidden=index===5;
    submit.hidden=index!==5;
    if(index===5){
      const value=id=>document.getElementById(id).value;
      const mode=form.querySelector('input[name=listingType]:checked').value;
      preview.textContent=[value('itemName'),value('condition'),value('description'),mode!=='Rent Only' && '₹'+value('priceBuy'),mode!=='Sell Only' && '₹'+value('priceRent')+'/day'].filter(Boolean).join(' · ');
    }
  }
  function advance(){
    for(const input of steps[current].querySelectorAll('input,select,textarea')){
      if(!input.checkValidity()){input.reportValidity();return;}
    }
    if(current===2 && !photoResults[0]?.ok){document.getElementById('photoError').style.display='block';return;}
    if(current===4){
      const mode=form.querySelector('input[name=listingType]:checked')?.value;
      if(!mode){document.getElementById('listingTypeError').style.display='block';return;}
      const ids=mode==='Both'?['priceBuy','priceRent']:[mode==='Sell Only'?'priceBuy':'priceRent'];
      for(const id of ids){
        const el=document.getElementById(id);
        if(!(el.valueAsNumber>0)){el.setCustomValidity('Enter a positive price.');el.reportValidity();el.setCustomValidity('');return;}
      }
    }
    show(current+1);
  }
  next.onclick=advance;
  back.onclick=()=>show(current-1);
  form.addEventListener('keydown',e=>{
    if(current<5 && e.key==='Enter' && e.target.matches('input:not([type=file])')){e.preventDefault();advance();}
  });
  show(0);
})();
