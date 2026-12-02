import {describe,it,expect} from 'vitest';
import {pilotShortlist} from './pilot-shortlist';
import type {RadarRow} from './consultative';
const p:RadarRow={id:'a',pilot_run_id:'run',name:'Clínica',source:'google_maps',status:'analisado',category:'Odontologia',score:75,analyzed_at:'2026-12-02',analysis:{observations:['Sinal observado']},email:'contato@clinica.test'};
describe('pilot shortlist',()=>{
 it('includes any niche and applies the configured minimum',()=>{expect(pilotShortlist([p,{...p,id:'b',category:'Engenharia',score:61},{...p,id:'c',score:60}],[],61).map(x=>x.id)).toEqual(['a','b']);expect(pilotShortlist([p],[],80)).toEqual([]);});
 it('excludes blocked, inbound, contacted, linked and incomplete analyses',()=>{expect(pilotShortlist([p,{...p,id:'b',source:'inbound'},{...p,id:'c',status:'contatado'},{...p,id:'d',lead_id:'lead'},{...p,id:'e',analysis_error:'error'},{...p,id:'f',pilot_run_id:null}],[],61).map(x=>x.id)).toEqual(['a']);expect(pilotShortlist([p],[{email:p.email}],61)).toEqual([]);});
});
