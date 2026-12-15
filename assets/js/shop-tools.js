const make=(tag,text,cls)=>{
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  return node;
};
function button(text,action,cls){
  const b=make('button',text,cls);
  b.type='button';b.onclick=action;
  return b;
}
const money=n=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2});
const offers=item=>[item.price,item.alternate].filter(Boolean);
const rupees=label=>Number(label.replaceAll(',','').match(/\d+(?:\.\d+)?/)?.[0]);

function estimate(item,section){
  const rent=offers(item).find(label=>/rent/i.test(label));
  const unit=rent?.match(/(?:per\s+|\/)(day|week|month)\b/i)?.[1]?.toLowerCase();
  const rate=rent && rupees(rent);
  if(!unit||!rate)return;
  const panel=make('details',null,'rent-estimate');
  const label=make('label','Number of '+unit+'s');
  const units=make('input');
  units.type='number';units.min='1';units.step='1';units.value='1';units.required=true;
  const start=make('input');start.type='date';
  const date=make('label','Start date (optional)');date.append(start);
  const result=make('output');
  function update(){
    const n=units.valueAsNumber;
    if(!units.validity.valid||!Number.isSafeInteger(n)||!Number.isFinite(rate*n)){
      result.textContent='Enter a positive whole number.';return;
    }
    let text='Estimated rent '+money(rate*n);
    const end=start.valueAsDate;
    if(end){
      if(unit==='month'){
        const day=end.getUTCDate();
        end.setUTCDate(1);end.setUTCMonth(end.getUTCMonth()+n+1,0);
        end.setUTCDate(Math.min(day,end.getUTCDate()));
      }else end.setUTCDate(end.getUTCDate()+n*(unit==='week'?7:1));
      if(Number.isFinite(end.getTime()))text+=' · Until '+end.toLocaleDateString('en-IN',{timeZone:'UTC',dateStyle:'medium'});
    }
    result.textContent=text;
  }
  label.append(units);panel.append(make('summary','Estimate rental cost'),label,date,result,make('small','Confirm availability and final terms with the seller.'));
  panel.oninput=update;update();
  section.querySelector('.cf-price').after(panel);
}

function tint(img){
  if(!img)return;
  const apply=()=>{
    try{
      const c=document.createElement('canvas');c.width=c.height=12;
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0,12,12);
      const p=ctx.getImageData(0,0,12,12).data;
      let r=0,g=0,b=0,n=0;
      for(let i=0;i<p.length;i+=4){
        if(p[i+3]<200||Math.max(p[i],p[i+1],p[i+2])-Math.min(p[i],p[i+1],p[i+2])<24)continue;
        r+=p[i];g+=p[i+1];b+=p[i+2];n++;
      }
      if(n)img.style.setProperty('--pigment','rgb('+[r,g,b].map(v=>Math.round(v/n)).join(' ')+')');
    }catch{/* Remote artwork can still be shown without colour sampling. */}
  };
  if(img.complete)apply();else img.addEventListener('load',apply,{once:true});
}
export function shopping({catalogue,byKey,listingUrl,prices,categoryLabels}){
  const selected=new Set();
  const detail=document.querySelector('.cf-detail section');
  const current=byKey.get(new URLSearchParams(location.search).get('id'));
  if(detail&&current){
    estimate(current,detail);
    document.querySelectorAll('.cf-detail figure img').forEach(tint);
    detail.querySelector('h2')?.classList.add('shop-seller');
  }
  const grid=document.querySelector('#marketplaceCards');
  if(grid){
    const places=[...new Set(catalogue.map(i=>i.location||i.college).filter(Boolean))];
    if(places.length){
      const list=make('datalist');list.id='listingLocations';
      for(const place of places)list.append(new Option(place,place));
      document.querySelector('#mktCollegeFilter').setAttribute('list',list.id);
      document.body.append(list);
    }
    const filters=document.querySelector('.cf-filters');
    const chart=make('div',null,'shop-histogram');
    chart.setAttribute('role','group');chart.setAttribute('aria-label','Filter by offer price in rupees');
    filters.querySelector('summary').after(chart);
    const redraw=()=>{
      const data=catalogue.flatMap(offers).filter(o=>document.querySelector(/rent/i.test(o)?'#rentToggle':'#buyToggle').checked).map(rupees).filter(Number.isFinite);
      chart.replaceChildren();if(!data.length)return;
      const width=Math.max(1,Math.ceil(Math.max(...data)/500)*100);
      for(let i=0;i<5;i++){
        const low=i*width,high=low+width;
        const count=data.filter(x=>x>=low&&(x<high||i===4&&x===high)).length;
        const bar=button(money(low),()=>{
          const min=document.querySelector('#mktPriceMin'),max=document.querySelector('#mktPriceMax');
          min.value=low;max.value=i===4?high:high-1;
          min.dispatchEvent(new Event('input',{bubbles:true}));
        });
        bar.title=count+' offers from '+money(low)+' to '+money(i===4?high:high-1);
        bar.setAttribute('aria-label',bar.title);
        bar.style.setProperty('--bar',Math.round(count/data.length*36)+'px');
        bar.disabled=!count;chart.append(bar);
      }
    };
    document.querySelector('.cf-catalogue-search').addEventListener('change',redraw);
    document.querySelector('#mktResetBtn')?.addEventListener('click',redraw);
    redraw();
  }
  const tray=make('aside',null,'compare-tray');
  tray.hidden=true;tray.setAttribute('aria-label','Listing comparison');
  const open=button('Compare',()=>show([...selected]),'cf-primary');
  const clear=button('Clear',()=>{selected.clear();sync();});
  tray.append(open,clear);document.body.append(tray);
  const modal=make('dialog',null,'shop-reader');
  modal.setAttribute('aria-labelledby','shop-reader-title');
  document.body.append(modal);
  const close=button('Close ×',()=>modal.close());
  const heading=make('h2');heading.id='shop-reader-title';
  const head=make('div',null,'shop-head');head.append(heading,close);
  const content=make('div',null,'shop-columns');
  const more=button('Next pair →',()=>{
    const start=content.scrollLeft>1;
    content.scrollTo({left:start?0:content.scrollWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  },'shop-pair');
  content.onscroll=()=>{more.textContent=content.scrollLeft>1?'← First pair':'Next pair →';};
  modal.append(head,more,content);
  modal.onclick=e=>{if(e.target===modal)modal.close();};
  function sync(){
    tray.hidden=!selected.size;
    open.textContent=selected.size===1?'Select another item':'Compare ('+selected.size+'/3)';
    open.disabled=selected.size<2;
    for(const b of document.querySelectorAll('[data-compare]')){
      const on=selected.has(b.dataset.compare);
      b.textContent=on?'Remove':'Compare';
      b.setAttribute('aria-label',(on?'Remove from comparison, ':'Compare ')+byKey.get(b.dataset.compare).name);
      b.setAttribute('aria-pressed',String(on));
      b.disabled=!on&&selected.size===3;
      b.title=b.disabled?'Remove an item to compare another':'';
    }
  }
  function compare(key){
    const b=button('Compare',()=>{
      if(selected.has(key))selected.delete(key);
      else if(selected.size<3)selected.add(key);
      sync();
      if(modal.open)modal.close();
    });
    b.dataset.compare=key;b.setAttribute('aria-label','Compare '+byKey.get(key).name);
    return b;
  }
  function show(keys){
    const multiple=keys.length>1;
    heading.textContent=multiple?'Compare listings':'Quick view';
    more.hidden=keys.length<3;
    more.textContent='Next pair →';
    content.replaceChildren();
    content.classList.toggle('multiple',multiple);
    for(const key of keys){
      const item=byKey.get(key);
      const col=make('article');
      const img=make('img');img.alt=item.name;img.src=item.image;tint(img);
      const copy=make('div',null,'shop-copy');
      const price=make('div',null,'cf-price');price.innerHTML=prices(item);
      const title=make('h3',item.name);
      copy.append(make('small',categoryLabels[item.category]||item.category),title,price);
      const facts=make('dl');
      for(const [k,v] of [['Condition',item.condition],['Location',item.location||item.college],['Size',item.size],['Seller',item.seller]]){
        if(!v||v==='NA'){
          if(!multiple||!keys.some(id=>{
            const record=byKey.get(id);
            const fact=k==='Location'?record.location||record.college:record[k.toLowerCase()];
            return fact&&fact!=='NA';
          }))continue;
        }
        facts.append(make('dt',k),make('dd',v&&v!=='NA'?v:'—'));
      }
      copy.append(facts);
      if(!multiple)copy.append(make('p',item.description));
      const link=make('a','View listing ↗','cf-primary');link.href=listingUrl(item);
      copy.append(link,compare(key));col.append(img,copy);content.append(col);
    }
    sync();modal.showModal();modal.scrollTop=content.scrollLeft=0;close.focus();
    modal.dispatchEvent(new Event('cf:panel-open',{bubbles:true}));
  }
  function enhance(card){
    if(card.querySelector('.shop-actions'))return;
    const key=card.querySelector('.cf-heart')?.dataset.key;
    if(!byKey.has(key))return;
    const row=make('div',null,'shop-actions');
    const peek=button('Quick view',()=>show([key]));
    peek.setAttribute('aria-label','Quick view of '+byKey.get(key).name);
    row.append(peek,compare(key));card.append(row);
  }
  const shelf=document.querySelector('.cf-shelf');
  if(shelf){
    const refreshSaved=()=>{shelf.querySelectorAll('.cf-card').forEach(enhance);sync();};
    new MutationObserver(refreshSaved).observe(shelf,{childList:true});refreshSaved();
  }
  if(grid){
    const refresh=()=>{grid.querySelectorAll('.cf-card').forEach(enhance);sync();};
    new MutationObserver(refresh).observe(grid,{childList:true});refresh();
  }
  document.addEventListener('cf:listings',()=>{
    document.querySelectorAll('#homeListings .cf-card,#promotedListings .cf-card').forEach(enhance);
    sync();
  });
  document.querySelectorAll('#homeListings .cf-card,#promotedListings .cf-card,#listingDetail .cf-card').forEach(enhance);
  sync();
}
