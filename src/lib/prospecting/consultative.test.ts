import { describe,it,expect } from 'vitest';
import { priorityCandidates,siteEvidence,isSuppressed,type RadarRow } from './consultative';
const p:RadarRow={id:'a',name:'Contabilidade A',source:'google_maps',status:'analisado',category:'Contabilidade',score:62,website:'https://a.com.br',email:'contato@a.com.br',analyzed_at:'2026-11-30',analysis:{site:{reachable:true,hasViewport:false},needs:{site:15}}};
describe('Radar consultivo',()=>{
 it('excludes inbound, converted, blocked and inaccessible sites',()=>{expect(priorityCandidates([p,{...p,id:'b',source:'inbound'},{...p,id:'c',lead_id:'lead'},{...p,id:'d',status:'descartado'},{...p,id:'e',analysis:{site:{reachable:false}}}],[]).map(x=>x.p.id)).toEqual(['a']);expect(priorityCandidates([p],[{domain:'a.com.br'}])).toEqual([]);});
 it('does not turn absent evidence into a defect',()=>{expect(siteEvidence({...p,analysis:{site:{reachable:true}}})).toEqual([]);expect(siteEvidence({...p,analysis_error:'timeout'})).toEqual([]);});
 it('honors phone and domain suppression',()=>{expect(isSuppressed({...p,phone:'+55 41 99999-9999'},[{phone:'41999999999'}])).toBe(true);expect(isSuppressed({...p,website:'https://www.a.com.br'},[{domain:'a.com.br'}])).toBe(true);});
 it('never recommends companies with a green-looking radar rank but score at or below 60',()=>{
   expect(priorityCandidates([{...p,id:'low',score:45,analysis:{site:{reachable:true,hasViewport:false},needs:{site:98}}},{...p,id:'sixty',score:60},{...p,id:'good',score:62}],[])
      .map(x=>x.p.id)).toEqual(['good']);
 });
 it('limits the shortlist without inventing records',()=>{expect(priorityCandidates(Array.from({length:8},(_,i)=>({...p,id:String(i)})),[])).toHaveLength(5);});
});
