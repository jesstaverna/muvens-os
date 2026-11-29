import { describe,it,expect } from 'vitest';
import { planResponses,type ResponseEvent } from './response-planner';
const event:ResponseEvent={id:'event',brand:'muvens',kind:'comment',actor_id:'actor',media_id:'123',text:'SITE',state:'received'};
const candidate={id:'flow',brand:'muvens',definition:{slug:'site',name:'Site',trigger:{kind:'comment',keywords:['SITE'],match:'exact',media_ids:[]},steps:[{type:'private_reply',text:'Oi'},{type:'crm_tag',tag:'Site'}]}};
describe('Response review planner',()=>{
 it('prepares exact ordered actions without executing them',()=>{const r=planResponses('muvens',event,[candidate]);expect(r.ok).toBe(true);expect(r.actions.map(a=>a.action_type)).toEqual(['private_reply','crm_tag']);});
 it('blocks conflicting response flows',()=>{expect(planResponses('muvens',event,[candidate,{...candidate,id:'other'}]).ok).toBe(false);});
 it('blocks another brand or ignored event',()=>{expect(planResponses('guria',event,[candidate]).ok).toBe(false);expect(planResponses('muvens',{...event,state:'ignored'},[candidate]).ok).toBe(false);});
});
