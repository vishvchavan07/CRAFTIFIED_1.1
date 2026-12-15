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
  const progress=document.createElement('progress');
  progress.className='listing-progress';
  steps[2].append(KKApi.disclosureField());
  progress.max=steps.length;
  progress.setAttribute('aria-label','Listing progress');
  form.prepend(status,progress);
  // Move the processed file, its quality metadata and the preview as a unit.
  const slots=[...form.querySelectorAll('.gallery-upload')];
  const swap=document.createElement('button');
  swap.type='button';swap.textContent='Swap main and second photos';swap.className='swap-photos';
  const hint=document.createElement('span');
  hint.setAttribute('role','status');
  form.querySelector('.gallery-grid').after(swap,hint);
  function ready(){
    return slots.every((input,i)=>photoResults[i]?.ok && input.files.length && document.getElementById('imgProgress'+i).style.display==='none');
  }
  function sync(){swap.disabled=!ready();}
  const watch=new MutationObserver(sync);
  for(const id of ['imgProgress0','imgProgress1','imgStatus0','imgStatus1']){
    watch.observe(document.getElementById(id),{attributes:true,childList:true});
  }
  let dragging;
  slots.forEach((input,i)=>{
    const box=input.parentElement;
    box.draggable=true;
    box.ondragstart=e=>{
      if(!ready())return e.preventDefault();
      e.dataTransfer.setData('text/plain',String(i));dragging=i;
    };
    box.ondragend=()=>{dragging=undefined;};
    box.ondragover=e=>{if(dragging!==undefined)e.preventDefault();};
    box.ondrop=e=>{
      if(dragging===undefined)return;
      e.preventDefault();
      if(dragging!==i)swap.click();
      dragging=undefined;
    };
  });
  swap.onclick=()=>{
    if(!ready())return;
    const files=slots.map(input=>input.files[0]);
    [photoResults[0],photoResults[1]]=[photoResults[1],photoResults[0]];
    slots.forEach((input,i)=>{
      const dt=new DataTransfer();dt.items.add(files[1-i]);input.files=dt.files;
      const result=photoResults[i];
      input.parentElement.querySelector('img').src=result.dataUrl;
      showSlotStatus(i,'✓ '+KKImageProcessor.formatCompressionStatus(result),'#16a34a');
      showSlotFlags(i,result.imageFlags);
    });
    hint.textContent='Main photo changed to '+files[1].name;
  };
  sync();
  const preview=document.createElement('div');
  preview.className='listing-summary';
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
    const moved=current!==index;
    current=index;
    progress.value=index+1;
    steps.forEach((s,i)=>s.hidden=i!==index);
    status.textContent='Step '+(index+1)+' of '+steps.length;
    back.hidden=index===0;
    next.hidden=index===5;
    submit.hidden=index!==5;
    if(moved){
      const heading=steps[index].querySelector('h2');
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
      status.scrollIntoView({block:'nearest'});
    }
    if(index===5){
      const value=id=>document.getElementById(id).value;
      const mode=form.querySelector('input[name=listingType]:checked').value;
      preview.replaceChildren();
      const image=new Image();image.src=photoResults[0].dataUrl;image.alt=value('itemName');
      const copy=document.createElement('div');
      for(const [tag,text] of [['h3',value('itemName')],['strong',[mode!=='Rent Only' && '₹'+value('priceBuy'),mode!=='Sell Only' && '₹'+value('priceRent')+'/day'].filter(Boolean).join(' · ')],['p',value('condition')],['p',value('description')]]){
        const field=document.createElement(tag);field.textContent=text;copy.append(field);
      }
      const details=document.createElement('p');
      details.textContent=[document.getElementById('category').selectedOptions[0]?.textContent,
        value('listingLocation').trim(),document.getElementById('negotiable').checked && 'Negotiable'].filter(Boolean).join(' · ');
      copy.insertBefore(details,copy.lastChild);
      preview.append(image,copy);
      const revise=document.createElement('div');
      revise.className='listing-revise';
      for(const [label,step] of [['Edit details',1],['Edit photos',2],['Edit pricing',4]]){
        const btn=document.createElement('button');
        btn.type='button';
        btn.textContent=label;
        btn.onclick=()=>show(step);
        revise.append(btn);
      }
      preview.append(revise);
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
