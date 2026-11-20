window.KKChat={
 getThreadsForUser(){return [...(KKState.kk_chats||[])].sort((a,b)=>b.lastUpdated.localeCompare(a.lastUpdated));},
 getThread(id){return this.getThreadsForUser().find(t=>t.id===id);},
 async refresh(){const r=await fetch('/api/chat/threads');if(r.ok)KKState.kk_chats=await r.json();},
 subscribe(id,cb){const timer=setInterval(async()=>{try{await this.refresh();cb(this.getThread(id));}catch{}},3000);return ()=>clearInterval(timer);}
};
