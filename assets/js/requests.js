(() => {
  const adminPage=location.pathname.endsWith('/admin.html');
  if(adminPage ? !KKState.staff : !KKState.kk_current_user) return;
  const host=document.querySelector(adminPage?'#sectionRequests':'#requests');
  if(!host)return;
  const title=document.createElement('h2');
  title.textContent=adminPage?'Booking and availability requests':'My requests';
  host.append(title);
  for(const request of [...KKState.kk_bookings].reverse()){
    const row=document.createElement('article');
    row.className='review-card';
    const label=document.createElement('strong');
    label.textContent=request.name+' · '+request.status;
    const details=document.createElement('p');
    details.textContent=[request.kind,request.requester,request.budget,new Date(request.createdAt).toLocaleDateString()].filter(Boolean).join(' · ');
    row.append(label,details);
    if(request.status==='Requested'&&(adminPage||request.owner===KKState.kk_user_email)){
      for(const status of ['Accepted','Declined']){
        const button=document.createElement('button');button.className='button button-secondary';
        button.textContent=status==='Accepted'?'Accept':'Decline';
        button.onclick=async()=>{if(await KKApi.post('bookings/status',{id:request.id,status}))location.reload();};
        row.append(button);
      }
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
