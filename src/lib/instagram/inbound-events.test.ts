import { describe,it,expect } from 'vitest';
import { normalizeInstagramEvents } from './inbound-events';
const muvens='17841461877688828',guria='17841448834596397';
const comment=(id:string,actor='123')=>({field:'comments',value:{id,text:'MAPA',from:{id:actor},media:{id:'987'}}});
describe('Instagram incoming events',()=>{
 it('isolates brands and deduplicates by external event ID',()=>{
 const events=normalizeInstagramEvents({object:'instagram',entry:[{id:muvens,changes:[comment('1'),comment('1')]},{id:guria,changes:[comment('1')]},{id:'999',changes:[comment('2')]}]});
 expect(events.map(e=>e.brand)).toEqual(['muvens','guria']);expect(events[0].event_key).not.toBe(events[1].event_key);
 });
 it('ignores own comments, echoes and unrelated recipients',()=>{
 const events=normalizeInstagramEvents({object:'instagram',entry:[{id:muvens,changes:[comment('1',muvens)],messaging:[{sender:{id:'123'},recipient:{id:muvens},message:{mid:'m1',text:'Oi'}},{sender:{id:muvens},recipient:{id:muvens},message:{mid:'m2',text:'Echo',is_echo:true}},{sender:{id:'123'},recipient:{id:guria},message:{mid:'m3',text:'Outro'}}]}]});
 expect(events).toHaveLength(1);expect(events[0]).toMatchObject({brand:'muvens',kind:'message',external_id:'m1',text:'Oi'});
 });
});
