import {NICHES,REGIONS,type Keyword} from './market-intelligence';
import {batchSchema,monthSchema} from './market-history';
export const MARKET_NICHES=['Contabilidade','Odontologia','Estética','Engenharia e construção'] as const;
export const MARKET_CITIES=['Curitiba/PR','Londrina/PR','Maringá/PR','Cascavel/PR','Ponta Grossa/PR'] as const;
export const MONTHS=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
export type MarketPlan={niche:string;region:string;startMonth:string;endMonth:string;observedOn:string;keywords:string[]};
export function marketSyncPlan(today:string):MarketPlan|null{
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
export function parseAdsMetrics(raw:unknown,plan:MarketPlan,currency:string){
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

const STATE_NAMES:Record<string,string>={PR:'Parana',SC:'Santa Catarina',RS:'Rio Grande do Sul',SP:'Sao Paulo',MG:'Minas Gerais'};
export function marketGeoSpec(region:string){
 if(!(REGIONS as readonly string[]).includes(region)||region==='Outra região'||region==='Região Metropolitana de Curitiba/PR')return null;
 if(region==='Brasil')return {name:'Brazil',canonical:'Brazil',type:'Country'};
 const [city,uf]=region.split('/');
 if(uf&&STATE_NAMES[uf])return {name:city,canonical:city+','+STATE_NAMES[uf]+',Brazil',type:'City'};
 if(!uf&&Object.values(STATE_NAMES).some(s=>norm(s)===norm(city)))return {name:city,canonical:city+',Brazil',type:'State'};
 return null;
}
export function exactMarketGeo(raw:unknown,region:string){
 const spec=marketGeoSpec(region);if(!spec)return null;
 const res=raw as {results?:{geoTargetConstant?:{resourceName?:string;canonicalName?:string;countryCode?:string;status?:string;targetType?:string}}[]};
 const matches=(res.results??[]).map(r=>r.geoTargetConstant).filter(g=>g?.countryCode==='BR'&&g.status==='ENABLED'&&g.targetType===spec.type&&norm((g.canonicalName??'').replace(/,\s+/g,','))===norm(spec.canonical)&&/^geoTargetConstants\/\d+$/.test(g.resourceName??''));
 return matches.length===1?matches[0]!.resourceName!:null;
}
export function researchDefaults(today:string){
 const [y,m]=today.split('-').map(Number);
 const month=(offset:number)=>new Date(Date.UTC(y,m-1-offset,1)).toISOString().slice(0,7);
 return {startMonth:month(4),endMonth:month(2),observedOn:today};
}
export function requestedMarketPlan(input:{niche:string;region:string;startMonth:string;endMonth:string},today:string):MarketPlan|null{
 const niche=NICHES.find(n=>n.name===input.niche);
 if(!niche||!marketGeoSpec(input.region)||!monthSchema.safeParse(input.startMonth).success||!monthSchema.safeParse(input.endMonth).success||input.startMonth>input.endMonth||input.endMonth>=today.slice(0,7))return null;
 const [sy,sm]=input.startMonth.split('-').map(Number),[ey,em]=input.endMonth.split('-').map(Number);
 if((ey-sy)*12+em-sm>=12)return null;
 return {...input,observedOn:today,keywords:[...niche.terms]};
}
