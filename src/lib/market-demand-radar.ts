import {NICHES,REGIONS} from './market-intelligence';
import {latestComparableRows,type SavedBatch} from './market-history';
const norm=(s:string)=>s.trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
export type RegionScope='national'|'state'|'city'|'metro'|'other';
export function regionScope(region:string):RegionScope{
 const r=norm(region);
 if(r==='brasil')return 'national';
 if(r.startsWith('região metropolitana'))return 'metro';
 if(/\/[a-z]{2}$/.test(r))return 'city';
 if(REGIONS.some(x=>norm(x)===r)&&r!=='outra região')return 'state';
 return 'other';
}
const monthIndex=(m:string)=>{const [y,n]=m.split('-').map(Number);return y*12+n-1;};
const fromIndex=(n:number)=>String(Math.floor(n/12)).padStart(4,'0')+'-'+String(n%12+1).padStart(2,'0');
export function previousPeriod(start:string,end:string){
 if(!start||!end||!/^\d{4}-(0[1-9]|1[0-2])$/.test(start)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(end))return null;
 const a=monthIndex(start),b=monthIndex(end);
 if(!Number.isFinite(a)||!Number.isFinite(b)||a>b)return null;
 return {start:fromIndex(a-(b-a+1)),end:fromIndex(a-1)};
}
export function demandRadar(batches:SavedBatch[],start:string,end:string,scope:RegionScope,term='',niche=''){
 const previous=previousPeriod(start,end);
 const key=(r:{niche:string;region:string;term:string})=>JSON.stringify([r.niche,norm(r.region),norm(r.term)]);
 const past=new Map(previous?latestComparableRows(batches,previous.start,previous.end,niche,'',term).map(r=>[key(r),r.volume]):[]);
 return latestComparableRows(batches,start,end,niche,'',term).filter(r=>regionScope(r.region)===scope&&r.volume!==null).map(r=>{
 const prior=past.get(key(r));const growth=typeof prior==='number'&&prior>0?Math.round(((r.volume!-prior)/prior)*1000)/10:null;
 return {...r,previousVolume:prior??null,growth,offer:NICHES.find(n=>n.name===r.niche)?.offer??'Diagnóstico digital'};
 });
}
export function demandPeriods(batches:SavedBatch[]){
 return [...new Set(batches.map(b=>b.startMonth+'|'+b.endMonth))].sort((a,b)=>b.split('|')[1].localeCompare(a.split('|')[1])||b.localeCompare(a));
}
