(() => {
  const adminPage=location.pathname.endsWith('/admin.html');
  if(adminPage ? !KKState.staff : !KKState.kk_current_user) return;
  const host=document.querySelector(adminPage?'#sectionRequests':'#requests');
  if(!host)return;
  const title=document.createElement('h2');
  title.textContent=adminPage?'Booking and availability requests':'My requests';
  host.append(title);
  const requestTypes = { mentor: 'Mentor session', item: 'Item availability', creator: 'Custom work' };
  const dateFormat = new Intl.DateTimeFormat('en-IN', {day: 'numeric', month: 'short', year: 'numeric'});
  for(const request of [...KKState.kk_bookings].reverse()){
    const row=document.createElement('article');
    row.className='review-card';
    const label=document.createElement('strong');
    label.textContent = request.name;
    const statusLabel = document.createElement('span');
    statusLabel.className = 'cf-request-status';
    statusLabel.textContent = request.status;
    statusLabel.dataset.status = request.status;
    const details = document.createElement('p');
    const requester = adminPage || request.requester !== KKState.kk_user_email ? request.requester : '';
    const created = new Date(request.createdAt);
    details.textContent = [
      requestTypes[request.kind] || request.kind,
      requester,
      request.budget,
      Number.isFinite(created.getTime()) && dateFormat.format(created)
    ].filter(Boolean).join(' · ');
    row.append(label, statusLabel, details);
    if (request.brief || request.preferredDate || request.reference) {
      const project = document.createElement('details');
      project.className = 'cf-project';
      const summary = document.createElement('summary');
      summary.textContent = 'Project details';
      project.append(summary);
      for (const text of [request.brief, request.preferredDate && 'Preferred date · ' + request.preferredDate]) {
        if (!text) continue;
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        project.append(paragraph);
      }
      if (request.reference) {
        const image = document.createElement('img');
        image.src = '/api/bookings/' + encodeURIComponent(request.id) + '/reference';
        image.alt = 'Project reference';
        image.loading = 'lazy';
        project.append(image);
      }
      row.append(project);
    }
    if(request.status==='Requested'&&(adminPage||request.owner===KKState.kk_user_email)){
      for(const status of ['Accepted','Declined']){
        const button=document.createElement('button');button.className='button button-secondary';
        button.textContent=status==='Accepted'?'Accept':'Decline';
        button.onclick=async()=>{if(await KKApi.post('bookings/status',{id:request.id,status}))location.reload();};
        row.append(button);
      }
    }
    if(!adminPage&&['Accepted','Requested'].includes(request.status)){
      const payBar=document.createElement('div');
      payBar.className='cf-pay-trigger-row';
      const numericAmount=Number(String(request.budget||'').replace(/,/g,'').match(/\d+/)?.[0])||950;
      const peer=request.owner||(request.requester!==KKState.kk_user_email?request.requester:'');
      const presetList=[...(window.campusCircleData?.featuredProfiles||[]),...(window.campusCircleData?.extraProfiles||[]),...(KKState.kk_user_profiles||[])];
      const matchedMaker=presetList.find(p=>(peer&&p.email===peer)||p.name===request.name);
      const creatorId=matchedMaker?.id||peer||request.name;
      const creatorEmail=peer||matchedMaker?.email||'';
      const rawAvatar=matchedMaker?.image||'';
      const creatorAvatar=rawAvatar&&!/^(https?:|data:|\/)/i.test(rawAvatar)?'/'+rawAvatar:rawAvatar;
      const payBtn=document.createElement('button');
      payBtn.type='button';
      payBtn.className='cf-pay-trigger-btn'+(request.status==='Accepted'?' is-primary':'');
      payBtn.textContent=request.status==='Accepted'?'Pay via Razorpay':'Preview payment';
      payBtn.onclick=async()=>{
        const {openCreatorPaymentModal}=await import('/assets/js/creator-payment.js');
        openCreatorPaymentModal({
          creatorId,
          creatorName:request.name,
          creatorRole:matchedMaker?.title||requestTypes[request.kind]||request.kind,
          creatorEmail:creatorEmail||undefined,
          creatorAvatar:creatorAvatar||undefined,
          amount:numericAmount,
          bookingId:request.id,
          brief:request.brief,
          preferredDate:request.preferredDate,
          requestKind:requestTypes[request.kind]||request.kind
        });
      };
      const checkoutUrl='creator-checkout.html?maker='+encodeURIComponent(creatorId)+'&name='+encodeURIComponent(request.name)+'&amount='+encodeURIComponent(String(numericAmount))+'&booking='+encodeURIComponent(request.id)+(request.brief?'&brief='+encodeURIComponent(request.brief):'')+(request.preferredDate?'&due='+encodeURIComponent(request.preferredDate):'');
      const checkoutLink=document.createElement('a');
      checkoutLink.className='cf-pay-trigger-btn';
      checkoutLink.href=checkoutUrl;
      checkoutLink.textContent='Checkout page ↗';
      payBar.append(payBtn,checkoutLink);
      if(request.requester===KKState.kk_user_email){
        const cancelBtn=document.createElement('button');
        cancelBtn.type='button';
        cancelBtn.className='cf-pay-trigger-btn cf-cancel-request-btn';
        cancelBtn.textContent='Cancel request';
        cancelBtn.onclick=async()=>{
          cancelBtn.disabled=true;
          cancelBtn.textContent='Cancelling…';
          const updated=await KKApi.post('bookings/status',{id:request.id,status:'Cancelled'});
          if(!updated){
            cancelBtn.disabled=false;
            cancelBtn.textContent='Cancel request';
            return;
          }
          request.status='Cancelled';
          statusLabel.textContent='Cancelled';
          statusLabel.dataset.status='Cancelled';
          payBar.remove();
        };
        payBar.append(cancelBtn);
      }
      if(request.status==='Accepted'&&peer&&peer!==KKState.kk_user_email){
        const fb=document.createElement('a');fb.className='button button-secondary';
        fb.href='feedback.html?target='+encodeURIComponent(peer)+'&listing='+encodeURIComponent(request.id);
        fb.textContent='Leave feedback';
        payBar.append(fb);
      }
      row.append(payBar);
    }
    host.append(row);
  }
  if(!KKState.kk_bookings.length)host.append('No requests yet.');
  if(adminPage){
    const heading=document.createElement('h2');heading.textContent='Feedback';host.append(heading);
    for(const f of [...KKState.kk_feedback].reverse()){
      const row=document.createElement('p');row.textContent=f.rating+'/5 · '+f.raterEmail+' → '+f.targetEmail+' · '+f.review;host.append(row);
    }
  }
})();
