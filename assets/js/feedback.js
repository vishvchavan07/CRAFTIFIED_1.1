window.KKFeedback={
 getStatsForUser(email){
   const rows=KKState.kk_feedback.filter(f=>f.targetEmail===email);
   return {count:rows.length,avg:rows.length?(rows.reduce((sum,f)=>sum+f.rating,0)/rows.length).toFixed(1):0};
 }
};
