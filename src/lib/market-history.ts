import {z} from 'zod';
import {NICHES,type Keyword} from './market-intelligence';
export const monthSchema=z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).refine(v=>v>='2000-01'&&v<='2100-12');
export const keywordSchema=z.object({term:z.string().trim().min(1).max(200),volume:z.number().int().min(0).max(1000000000).nullable(),competition:z.string().trim().max(80),bidLow:z.number().min(0).max(100000).nullable(),bidHigh:z.number().min(0).max(100000).nullable()}).refine(r=>r.bidLow===null||r.bidHigh===null||r.bidLow<=r.bidHigh);
export const batchSchema=z.object({niche:z.string().refine(v=>NICHES.some(n=>n.name===v)),region:z.string().trim().min(2).max(100),startMonth:monthSchema,endMonth:monthSchema,observedOn:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v}),rows:z.array(keywordSchema).min(1).max(500)}).superRefine((v,ctx)=>{
 if(v.startMonth>v.endMonth||v.endMonth>v.observedOn.slice(0,7))ctx.addIssue({code:'custom',path:['endMonth'],message:'Período de pesquisa inválido.'});
 if(new Set(v.rows.map(r=>normalize(r.term))).size!==v.rows.length)ctx.addIssue({code:'custom',path:['rows'],message:'Palavras-chave duplicadas.'});
});
export type BatchInput=z.output<typeof batchSchema>;
export type SavedBatch=BatchInput&{id:string;createdAt:string;source?:'manual'|'google_ads_api'};
const normalize=(s:string)=>s.trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
export function canonicalBatch(b:BatchInput){return JSON.stringify({niche:b.niche,region:normalize(b.region),startMonth:b.startMonth,endMonth:b.endMonth,observedOn:b.observedOn,rows:b.rows.map(r=>({...r,term:normalize(r.term),competition:normalize(r.competition)})).sort((a,b)=>a.term.localeCompare(b.term,'pt-BR'))});}
export function latestComparableRows(batches:SavedBatch[],startMonth:string,endMonth:string,niche:string,region:string,term:string){
 const seen=new Set<string>();const out:(Keyword&{niche:string;region:string;period:string;observedOn:string})[]=[];
 for(const b of [...batches].sort((a,b)=>b.observedOn.localeCompare(a.observedOn)||b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id))){
  if(b.startMonth!==startMonth||b.endMonth!==endMonth||(niche&&b.niche!==niche)||(region&&b.region!==region))continue;
  for(const r of b.rows){if(term&&normalize(r.term)!==normalize(term))continue;const k=JSON.stringify([b.niche,normalize(b.region),normalize(r.term)]);if(seen.has(k))continue;seen.add(k);out.push({...r,niche:b.niche,region:b.region,period:b.startMonth+' – '+b.endMonth,observedOn:b.observedOn});}
 }
 return out.sort((a,b)=>(b.volume??-1)-(a.volume??-1)||a.term.localeCompare(b.term,'pt-BR'));
}
export function periodOptions(batches:SavedBatch[]){return [...new Set(batches.map(b=>b.startMonth+'|'+b.endMonth))].sort().reverse();}
