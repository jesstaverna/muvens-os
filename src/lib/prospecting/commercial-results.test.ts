import {it,expect} from 'vitest';
import {commercialResults,type Prospect} from './commercial-results';
it('does not count inbound or a conversion as proof of first contact; counts unique companies and linked contracts',()=>{
 const a:Prospect={id:'a',source:'google_maps',status:'convertido',lead_id:'l',analyzed_at:'2026-11-30',analysis_error:null,report_first_viewed_at:null};
 const r=commercialResults({prospects:[a,{...a,id:'b',source:'inbound',lead_id:'z'},{...a,id:'c',lead_id:null,status:'analisado'}],messages:[{prospect_id:'c',channel:'email',status:'enviada',sent_at:'2026-11-30'},{prospect_id:'c',channel:'whatsapp_manual',status:'enviada',sent_at:'2026-11-30'},{prospect_id:'a',channel:'email',status:'rascunho',sent_at:null}],leadIds:['l','z'],proposals:[{id:'p',lead_id:'l',status:'aceita',sent_at:'2026-11-30',total_value:5000},{id:'q',lead_id:'z',status:'aceita',sent_at:'2026-11-30',total_value:2000}],contracts:[{id:'s',proposal_id:'p',status:'assinado',signed_at:'2026-11-30',total_value:5000},{id:'t',proposal_id:'q',status:'assinado',signed_at:'2026-11-30',total_value:2000}],qualifications:[]});
 expect(r).toMatchObject({found:2,contacted:1,email:1,whatsapp:1,leads:1,signed:1,signedValue:5000,accepted:1});
});
