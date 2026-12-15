const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validate}=require('../backend/discovery');
const domains=require('../assets/js/skills');
const fixture=domains.flatMap(d=>d.roles.map(profession=>({profession,domain:d.name}))).map((role,i)=>({
 ...role,candidate_id:'craftified-discovery-in-'+String(i+1).padStart(3,'0'),display_name:'Test '+i,
 reported_location:'Unconfirmed',match_note:'Review',public_source_url:'https://example.org/'+i,
 profile_type:'external_creator_candidate',publication_status:'internal_only',consent_status:'not_obtained',
 onboarding_status:'not_contacted',bookable:false,is_craftified_verified:false,can_receive_payments:false,
 price_inr:null,portfolio_media:[],expertise:[],suggested_service_categories:[],suggested_portfolio_requirements:[]
}));
test('The public skill vocabulary maps 64 roles across eight domains',()=>{
 assert.equal(domains.length,8);
 assert.equal(validate(fixture).length,64);
});
test('Ambiguous records and changes to publication permissions fail closed',()=>{
 for(const patch of [{candidate_id:fixture[1].candidate_id},{public_source_url:fixture[1].public_source_url},
    {domain:'Unknown'},{public_source_url:'http://example.org/'},{bookable:true},
    {can_receive_payments:true},{publication_status:'public'},{is_craftified_verified:true},
    {consent_status:'obtained'},{price_inr:50},{portfolio_media:['photo']}]){
   assert.throws(()=>validate([{...fixture[0],...patch},...fixture.slice(1)]));
 }
});
