import {describe,expect,it} from 'vitest';
import {parseKeywordRows,summarizeProspects} from './market-intelligence';
describe('market intelligence',()=>{
 it('keeps missing data distinct from zero and parses Brazilian currency',()=>{
  expect(parseKeywordRows('site;0;Alta;R$ 1,50;3,90\nseo;;Média;;').rows).toEqual([{term:'site',volume:0,competition:'Alta',bidLow:1.5,bidHigh:3.9},{term:'seo',volume:null,competition:'Média',bidLow:null,bidHigh:null}]);
 });
 it('rejects invalid and duplicate rows',()=>{expect(parseKeywordRows('site;20;Alta;1;2\nSITE;30;Alta;1;2\nseo;abc;Alta;1;2').errors).toBe(2)});
 it('groups by city and category and qualifies strictly above 60',()=>{
  const rows=[{category:'Clínica',city:'Curitiba',score:60,status:'novo'},{category:'clínica',city:'Curitiba',score:61,status:'convertido'},{category:'Clínica',city:'Londrina',score:null,status:'novo'}];
  expect(summarizeProspects(rows)).toEqual([{category:'Clínica',city:'Curitiba',total:2,analyzed:2,qualified:1,converted:1},{category:'Clínica',city:'Londrina',total:1,analyzed:0,qualified:0,converted:0}]);
 });
});

it('identifica as linhas de uma lista sem métricas',()=>{expect(parseKeywordRows('site para contabilidade\nmarketing contábil\ngoogle meu negócio para contabilidade').invalidLines).toEqual([1,2,3]);});
