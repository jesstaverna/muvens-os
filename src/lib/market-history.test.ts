import {describe,it,expect} from 'vitest';
import {batchSchema,canonicalBatch,latestComparableRows,type SavedBatch} from './market-history';
const r={term:'site para contabilidade',volume:20,competition:'Média',bidLow:1,bidHigh:2};
const b:SavedBatch={id:'a',createdAt:'2026-12-01T00:00:00Z',niche:'Contabilidade',region:'Curitiba/PR',startMonth:'2025-12',endMonth:'2026-11',observedOn:'2026-12-01',rows:[r]};
describe('market history',()=>{
 it('rejects malformed periods and duplicate terms',()=>{expect(batchSchema.safeParse({...b,startMonth:'2027-01'}).success).toBe(false);expect(batchSchema.safeParse({...b,rows:[r,{...r,term:'SITE PARA CONTABILIDADE'}]}).success).toBe(false);});
 it('normalizes order and text for duplicate imports',()=>{expect(canonicalBatch({...b,region:' curitiba/pr ',rows:[{...r,term:r.term.toUpperCase()}]})).toBe(canonicalBatch(b));});
 it('selects most recent observation for exact period and term only',()=>{const newer={...b,id:'b',observedOn:'2026-12-02',rows:[{...r,volume:50}]};const other={...b,id:'c',startMonth:'2026-01',rows:[{...r,volume:999}]};expect(latestComparableRows([b,newer,other],b.startMonth,b.endMonth,b.niche,'',r.term).map(x=>x.volume)).toEqual([50]);});
 it('preserves zero and missing values distinctly',()=>{expect(latestComparableRows([{...b,rows:[{...r,volume:null},{...r,term:'seo',volume:0}]}],b.startMonth,b.endMonth,'','','').map(x=>x.volume)).toEqual([0,null]);});
});
