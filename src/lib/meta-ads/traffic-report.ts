import 'server-only';
import type { InstagramBrand } from '@/lib/instagram/connection';
import { adsMetrics,type AdsMetrics } from './metrics';
import { adsRange,classifyCampaign,type AdsPeriod } from './period';
type Campaign={id:string;name:string;status:string;group:string;metrics?:AdsMetrics;budget?:number;budgetKind?:'daily'|'lifetime'};
type Detail={id:string;name:string;metrics:AdsMetrics};
type Daily={date:string;metrics:AdsMetrics};
export type TrafficReport={state:'missing'|'error'|'connected';message?:string;account?:{name:string;currency:string;timezone:string};range?:{since:string;until:string};total?:AdsMetrics;campaigns:Campaign[];daily:Daily[];adsets:Detail[];ads:Detail[];partial:boolean;detailCampaign?:string};
const idValid=(v:unknown):v is string=>typeof v==='string'&&/^\d{1,32}$/.test(v);
const rows=(v:any):Record<string,unknown>[]=>Array.isArray(v?.data)?v.data.filter((x:unknown)=>x&&typeof x==='object'&&!Array.isArray(x)):[];
function budget(v:unknown,currency:string){if(currency!=='BRL'||typeof v!=='string'||!/^\d+$/.test(v))return undefined;const n=Number(v);return Number.isSafeInteger(n)&&n>0?n/100:undefined;}
export async function getTrafficReport(brand:InstagramBrand,period:AdsPeriod,customSince?:string,customUntil?:string,selected?:string):Promise<TrafficReport>{
 const base:TrafficReport={state:'missing',campaigns:[],daily:[],adsets:[],ads:[],partial:false};
 const suffix=brand==='muvens'?'MUVENS':'GURIA',token=process.env['META_ADS_'+suffix+'_ACCESS_TOKEN']?.trim(),id=process.env['META_ADS_'+suffix+'_ACCOUNT_ID']?.trim().replace(/^act_/,'');
 const version=process.env.META_ADS_GRAPH_VERSION||process.env.INSTAGRAM_GRAPH_VERSION||'v27.0';
 if(!token||!id)return {...base,message:'Conta de anúncios ainda não configurada.'};
 if(!idValid(id)||!/^v\d+\.\d+$/.test(version))return {...base,state:'error',message:'Configuração inválida.'};
 const root='https://graph.facebook.com/'+version+'/act_'+id;
 async function get(path:string,params:Record<string,string>){
  const url=new URL(root+path);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
  try{const res=await fetch(url,{headers:{Authorization:'Bearer '+token},method:'GET',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});const body=await res.json();return res.ok&&!body?.error?body:null;}catch{return null;}
 }
 const a=await get('',{fields:'id,name,currency,timezone_name'});
 if(a?.id!=='act_'+id||typeof a.name!=='string'||typeof a.currency!=='string'||!/^([A-Z]{3})$/.test(a.currency)||typeof a.timezone_name!=='string')return {...base,state:'error',message:'Não foi possível validar conta e fuso horário. Verifique ads_read.'};
 let range;try{range=adsRange(period,a.timezone_name,customSince,customUntil);}catch{return {...base,state:'error',message:'Fuso horário da conta inválido.'};}
 const account={name:a.name,currency:a.currency,timezone:a.timezone_name};
 if(!range)return {...base,state:'connected',account,message:'Período personalizado inválido: escolha até 90 dias, sem datas futuras.'};
 const fields='spend,impressions,reach,clicks,actions',time_range=JSON.stringify(range);
 const [total,list,performance,daily]=await Promise.all([
  get('/insights',{fields,level:'account',time_range}),
  get('/campaigns',{fields:'id,name,effective_status,stop_time,daily_budget,lifetime_budget',limit:'100'}),
  get('/insights',{fields:'campaign_id,campaign_name,'+fields,level:'campaign',time_range,limit:'100'}),
  get('/insights',{fields:'date_start,'+fields,level:'account',time_increment:'1',time_range,limit:'100'})
 ]);
 const map=new Map<string,Campaign>();
 for(const r of rows(list)){
  if(!idValid(r.id)||typeof r.name!=='string')continue;
  const status=typeof r.effective_status==='string'?r.effective_status:'UNKNOWN';
  const db=budget(r.daily_budget,account.currency),lb=budget(r.lifetime_budget,account.currency);
  map.set(r.id,{id:r.id,name:r.name,status,group:classifyCampaign(status,typeof r.stop_time==='string'?r.stop_time:undefined),budget:db??lb,budgetKind:db!==undefined?'daily':lb!==undefined?'lifetime':undefined});
 }
 for(const r of rows(performance)){
  if(!idValid(r.campaign_id)||typeof r.campaign_name!=='string')continue;
  const item=map.get(r.campaign_id)??{id:r.campaign_id,name:r.campaign_name,status:'UNKNOWN',group:'other'};
  map.set(r.campaign_id,{...item,metrics:adsMetrics(r)});
 }
 const dailyRows=rows(daily).flatMap(r=>typeof r.date_start==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date_start)&&r.date_start>=range.since&&r.date_start<=range.until?[{date:r.date_start,metrics:adsMetrics(r)}]:[]).sort((a,b)=>a.date.localeCompare(b.date));
 let partial=[total,list,performance,daily].some(r=>!Array.isArray(r?.data)||!!r?.paging?.next);
 let adsets:Detail[]=[],ads:Detail[]=[],detailCampaign:string|undefined;
 if(idValid(selected)&&map.has(selected)){
  detailCampaign=selected;
  const filtering=JSON.stringify([{field:'campaign.id',operator:'EQUAL',value:selected}]);
  const [sets,creatives]=await Promise.all([get('/insights',{fields:'campaign_id,adset_id,adset_name,'+fields,level:'adset',time_range,filtering,limit:'100'}),get('/insights',{fields:'campaign_id,ad_id,ad_name,'+fields,level:'ad',time_range,filtering,limit:'100'})]);
  const parse=(v:any,key:'adset'|'ad')=>rows(v).flatMap(r=>r.campaign_id===selected&&idValid(r[key+'_id'])&&typeof r[key+'_name']==='string'?[{id:r[key+'_id'] as string,name:r[key+'_name'] as string,metrics:adsMetrics(r)}]:[]);
  adsets=parse(sets,'adset');ads=parse(creatives,'ad');
  partial=partial||[sets,creatives].some(r=>!Array.isArray(r?.data)||!!r?.paging?.next);
 }
 return {...base,state:'connected',account,range,total:rows(total).length===1?adsMetrics(rows(total)[0]):undefined,campaigns:[...map.values()],daily:dailyRows,adsets,ads,partial,detailCampaign};
}
