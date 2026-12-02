import {NICHES,type Keyword} from './market-intelligence';
import {batchSchema} from './market-history';
export const MARKET_NICHES=['Contabilidade','Odontologia','Estética','Engenharia e construção'] as const;
export const MARKET_CITIES=['Curitiba/PR','Londrina/PR','Maringá/PR','Cascavel/PR','Ponta Grossa/PR'] as const;
export const MONTHS=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
export function marketSyncPlan(today:string){
 const [y,m,d]=today.split('-').map(Number);
 if(d<5||d>24)return null;
 const i=d-5,niche=MARKET_NICHES[i%4],region=MARKET_CITIES[Math.floor(i/4)];
 // End two months before collection month, allowing for Google's publication lag.
 const month=(offset:number)=>new Date(Date.UTC(y,m-1-offset,1)).toISOString().slice(0,7);
 return {niche,region,startMonth:month(4),endMonth:month(2),observedOn:today,keywords:[...NICHES.find(n=>n.name===niche)!.terms]};
}
export function adsMonth(month:string){const [y,m]=month.split('-').map(Number);return {year:y,month:MONTHS[m-1]};}
const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
export function exactParanaGeo(raw:unknown,region:string){
 const res=raw as {results?:{geoTargetConstant?:{resourceName?:string;canonicalName?:string;countryCode?:string;status?:string;targetType?:string}}[]};
 const expected=norm(region.split('/')[0]+',Parana,Brazil');
 const ids=(res.results??[]).map(r=>r.geoTargetConstant).filter(g=>g?.countryCode==='BR'&&g.status==='ENABLED'&&g.targetType==='City'&&norm((g.canonicalName??'').replace(/,\s+/g,','))===expected&&/^geoTargetConstants\/\d+$/.test(g.resourceName??''));
 return ids.length===1?ids[0]!.resourceName!:null;
}
function number(raw:unknown,scale=1){if(typeof raw!=='number'&&!(typeof raw==='string'&&/^\d+$/.test(raw)))return null;const v=Number(raw);return Number.isSafeInteger(v)&&v>=0?v/scale:null;}
export function parseAdsMetrics(raw:unknown,plan:NonNullable<ReturnType<typeof marketSyncPlan>>,currency:string){
 const res=raw as {results?:{text?:string;closeVariants?:string[];keywordMetrics?:{avgMonthlySearches?:unknown;monthlySearchVolumes?:{year?:unknown;month?:string;monthlySearches?:unknown}[];competition?:string;lowTopOfPageBidMicros?:unknown;highTopOfPageBidMicros?:unknown}}[]};
 const expectedMonths:string[]=[];const [sy,sm]=plan.startMonth.split('-').map(Number);for(let i=0;i<12;i++){const month=new Date(Date.UTC(sy,sm-1+i,1)).toISOString().slice(0,7);if(month>plan.endMonth)break;expectedMonths.push(month);}
 const rows:Keyword[]=[];const seen=new Set<string>();const allowed=new Set(plan.keywords.map(norm));
 for(const r of res.results??[]){const m=r.keywordMetrics,t=r.text?.trim();if(!m||!t||seen.has(norm(t))||(!allowed.has(norm(t))&&!(r.closeVariants??[]).some(v=>allowed.has(norm(v)))))continue;
 const monthly=new Map<string,number|null>();for(const v of m.monthlySearchVolumes??[]){const y=number(v.year),month=MONTHS.indexOf(v.month??'')+1;if(y!==null&&month>0)monthly.set(y+'-'+String(month).padStart(2,'0'),number(v.monthlySearches));}
 const complete=expectedMonths.length>0&&expectedMonths.every(k=>monthly.has(k)&&monthly.get(k)!==null);if(!complete)continue;
 const volume=number(m.avgMonthlySearches);const bidLow=currency==='BRL'?number(m.lowTopOfPageBidMicros,1e6):null,bidHigh=currency==='BRL'?number(m.highTopOfPageBidMicros,1e6):null;
 if(volume===null&&bidLow===null&&bidHigh===null)continue;
 rows.push({term:t,volume,competition:({LOW:'Baixa',MEDIUM:'Média',HIGH:'Alta'} as Record<string,string>)[m.competition??'']??'—',bidLow,bidHigh});seen.add(norm(t));}
 if(!rows.length)return null;
 return batchSchema.parse({...plan,rows});
}
