import { describe,it,expect } from 'vitest';
import { evaluateDrafts,simulationRecord } from './automation-evaluator';
import { flowSchema } from './automation-schema';
const definition={slug:'exemplo',name:'Teste',trigger:{kind:'comment',keywords:['TESTE'],match:'exact',media_ids:[]},steps:[{type:'private_reply',text:'Oi'}]};
describe('Simulation evaluator',()=>{
 it('isolates brands and detects overlapping response rules',()=>{
 const result=evaluateDrafts('muvens',[{id:'1',brand:'muvens',definition},{id:'2',brand:'guria',definition},{id:'3',brand:'muvens',definition}],{kind:'comment',text:'teste'});
 expect(result.matches.map(r=>r.id)).toEqual(['1','3']);expect(result.conflict).toBe(true);
 });
 it('does not treat invalid definitions or another brand as candidates',()=>{
 expect(evaluateDrafts('muvens',[{id:'1',brand:'guria',definition},{id:'2',brand:'muvens',definition:{}}],{kind:'comment',text:'teste'}).matches).toEqual([]);
 });
 it('records dry-run results, never a successful real send',()=>{
 expect(simulationRecord(flowSchema.parse(definition),{kind:'comment',text:'teste'},true)).toMatchObject({status:'conflict',result:{simulation_only:true,conflict:true}});
 });
});
