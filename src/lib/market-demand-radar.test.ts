import {describe,it,expect} from 'vitest';
import {demandRadar,regionScope,previousPeriod} from './market-demand-radar';
import type {SavedBatch} from './market-history';
const b:SavedBatch={id:'a',createdAt:'2026-12-01',niche:'Contabilidade',region:'Curitiba/PR',startMonth:'2026-09',endMonth:'2026-11',observedOn:'2026-12-01',rows:[{term:'site para contabilidade',volume:20,competition:'Média',bidLow:1,bidHigh:2}]};
describe('demand radar',()=>{
 it('compares equivalent previous periods including year transitions',()=>{expect(previousPeriod('2026-01','2026-03')).toEqual({start:'2025-10',end:'2025-12'});});
 it('never compares mixed geographic scopes or missing volume',()=>{const rows=demandRadar([b,{...b,id:'b',region:'Brasil'},{...b,id:'c',region:'Londrina/PR',rows:[{...b.rows[0],volume:null}]}],b.startMonth,b.endMonth,'city');expect(rows.map(x=>x.region)).toEqual(['Curitiba/PR']);expect(regionScope('Região Metropolitana de Curitiba/PR')).toBe('metro');});
 it('compares same region and keyword without treating zero as growth',()=>{const old={...b,id:'old',startMonth:'2026-06',endMonth:'2026-08',rows:[{...b.rows[0],volume:10}]};expect(demandRadar([b,old],b.startMonth,b.endMonth,'city')[0].growth).toBe(100);expect(demandRadar([b,{...old,rows:[{...old.rows[0],volume:0}]}],b.startMonth,b.endMonth,'city')[0].growth).toBeNull();});
});
