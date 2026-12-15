// Counts are built only from the records already available to this page.
function breakdown(records, labelFor, label) {
  const counts = new Map();
  for(const record of records) {
    const key=labelFor(record);
    if(key) counts.set(key,(counts.get(key)||0)+1);
  }
  if(!counts.size)return;
  const group=document.createElement('section');
  group.className='cf-breakdown';
  group.setAttribute('aria-label',label);
  for(const [name,count] of [...counts].sort((a,b)=>b[1]-a[1]).slice(0,6)){
    const row=document.createElement('div');
    const text=document.createElement('span');
    text.textContent=name;
    const number=document.createElement('strong');
    number.textContent=count;
    const bar=document.createElement('i');
    bar.style.setProperty('--share',count/records.length*100+'%');
    row.append(text,number,bar);
    group.append(row);
  }
  return group;
}

export function activity(state) {
  const admin=document.querySelector('#adminShell');
  if(admin && state.staff && state.kk_review_queue) {
    const stats=admin.querySelector('#statsRow');
    const details=document.createElement('details');
    details.className='cf-activity';
    details.innerHTML='<summary>Marketplace activity</summary>';
    const add=(title,items,key)=>{
      const chart=breakdown(items,key,title);
      if(!chart)return;
      const heading=document.createElement('h3');
      heading.textContent=title;
      details.append(heading,chart);
    };
    add('Review status',state.kk_review_queue,item=>item.status);
    add('Listing categories',state.kk_user_listings,item=>item.category);
    add('Top listing locations',state.kk_user_listings,item=>item.location?.trim());
    if(details.childElementCount>1)stats.after(details);
  }
  const account=state.kk_current_user;
  const storefront=document.querySelector('#sellerListings');
  if(account && storefront && account.roles?.includes('seller')){
    const mine=state.kk_user_listings.filter(item=>item.sellerContact===account.email);
    storefrontPreview(storefront,mine);
    const chart=breakdown(mine,item=>item.imageApproved?'Approved':'Awaiting approval','Listing status');
    if(chart)storefront.querySelector('#myListingsContainer').before(chart);
  }
  const requests=document.querySelector('#requests,#sectionRequests');
  if(requests && (account || state.staff)) {
    projectViewer(requests);
    const chart=breakdown(state.kk_bookings,item=>item.status,'Request status');
    if(chart){
      requests.querySelector('h2')?.after(chart);
      requestTimeline(requests,chart);
    }
  }
  animateTotals();
}

// Filter the existing request cards in place so their handlers, private data
// and open project details remain owned by the original dashboard.
function requestTimeline(host,chart){
  const entries=[...host.querySelectorAll('.review-card')].filter(card=>card.querySelector('.cf-request-status'));
  if(!entries.length)return;
  host.classList.add('request-history');
  if(chart.children.length<2)return;
  const reset=document.createElement('button');
  reset.type='button';
  reset.className='all-requests';
  reset.textContent='All requests';
  reset.setAttribute('aria-pressed','true');
  const controls=[reset];
  function choose(active,status){
    for(const control of controls)control.setAttribute('aria-pressed',String(control===active));
    for(const card of entries)card.hidden=!!status && card.querySelector('.cf-request-status').dataset.status!==status;
  }
  for(const row of chart.children){
    const label=row.querySelector('span');
    const button=document.createElement('button');
    button.type='button';
    button.className='request-filter';
    button.textContent=label.textContent;
    button.setAttribute('aria-pressed','false');
    button.onclick=()=>choose(button,button.textContent);
    controls.push(button);
    label.replaceWith(button);
  }
  reset.onclick=()=>choose(reset,null);
  chart.before(reset);
}

function animateTotals(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||navigator.connection?.saveData)return;
  const watch=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      const node=entry.target;
      watch.unobserve(node);
      node.animate([{opacity:.2,translate:'0 8px'},{opacity:1,translate:'0 -1px',offset:.74},{translate:'0 0'}],
        {duration:430,easing:'ease-out'});
    }
  });
  document.querySelectorAll('.stat-card .num,.cf-breakdown strong,.cf-request-status').forEach(n=>watch.observe(n));
}

function storefrontPreview(storefront,mine){
  const available=mine.filter(item=>item.imageApproved && item.id);
  if(!available.length)return;
  const view=document.createElement('details');
  view.className='store-preview';
  const summary=document.createElement('summary');
  summary.textContent='Preview public listings ('+available.length+')';
  const strip=document.createElement('div');
  for(const item of available){
    const link=document.createElement('a');
    link.href='listing.html?id='+encodeURIComponent(item.id);
    const image=new Image();image.loading='lazy';image.src=item.image;image.alt='';
    const name=document.createElement('strong');name.textContent=item.name;
    const price=document.createElement('span');
    price.textContent=[item.price,item.alternate].filter(Boolean).join(' · ');
    link.append(image,name,price);strip.append(link);
  }
  view.append(summary,strip);
  storefront.querySelector('#myListingsContainer').before(view);
}

function projectViewer(host){
  const attachments=host.querySelectorAll('.cf-project img');
  if(!attachments.length)return;
  const dialog=document.createElement('dialog');
  dialog.setAttribute('aria-label','Project reference');
  dialog.className='project-image';
  const close=document.createElement('button');
  close.type='button';close.textContent='Close ×';close.onclick=()=>dialog.close();
  const full=new Image();full.alt='Project reference';
  dialog.append(close,full);
  document.body.append(dialog);
  dialog.onclose=()=>full.removeAttribute('src');
  for(const photo of attachments){
    const open=document.createElement('button');
    open.type='button';open.setAttribute('aria-label','Enlarge project reference');
    open.className='reference-open';
    photo.replaceWith(open);open.append(photo);
    open.onclick=()=>{full.src=photo.src;dialog.showModal();};
  }
}
