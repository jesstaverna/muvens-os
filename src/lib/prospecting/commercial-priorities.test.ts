import {describe,it,expect} from 'vitest';
import {commercialPriorities,type PriorityLead} from './commercial-priorities';
const now=new Date('2026-12-02T15:00:00Z');
const l:PriorityLead={id:'a',name:'Lead',company:null,last_contact_at:null,next_action:null,next_action_at:null,created_at:'2026-12-01T00:00:00Z',form_origin:'sites'};
describe('commercial priorities',()=>{
 it('deduplicates by lead, prioritizes overdue actions, then hot questionnaire',()=>{const q={lead_id:'a',fit:'quente',score:80,answered_at:'2026-12-02T10:00:00Z'};const r=commercialPriorities([l,{...l,id:'b',next_action:'Retornar',next_action_at:'2026-12-02T09:00:00Z'}],[q],now);expect(r.map(x=>x.kind)).toEqual(['due','hot']);});
 it('does not classify already contacted leads or unqualified scores as hot',()=>{const q={lead_id:'a',fit:'quente',score:69,answered_at:'2026-12-02T10:00:00Z'};expect(commercialPriorities([l],[q],now)[0].kind).toBe('inbound');expect(commercialPriorities([{...l,last_contact_at:'2026-12-02T11:00:00Z'}],[{...q,score:90}],now)[0].kind).toBe('hot');expect(commercialPriorities([l],[{...q,score:90}],now,[{lead_id:'a',created_at:'2026-12-02T11:00:00Z',kind:'whatsapp'}])).toEqual([]);expect(commercialPriorities([l],[{...q,score:90}],now,[{lead_id:'a',created_at:'2026-12-02T11:00:00Z',kind:'sistema'}])[0].kind).toBe('hot');});
});
