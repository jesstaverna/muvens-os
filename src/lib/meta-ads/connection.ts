import 'server-only';
import type { InstagramBrand } from '@/lib/instagram/connection';
import { analyticsWindow,type AnalyticsDays } from '@/lib/instagram/analytics-period';
import { adsMetrics,type AdsMetrics } from './metrics';
type Campaign={id:string;name:string;metrics:AdsMetrics};
type AdsReport={state:'missing'|'error'|'connected';detail?:string;account?:{name:string;currency:string};total?:AdsMetrics;campaigns:Campaign[];partial?:boolean;since:string;until:string};
export async function getAdsReport(brand:InstagramBrand,days:AnalyticsDays):Promise<AdsReport>{
 const {since,until}=analyticsWindow(days);
 const base={campaigns:[],since,until};
 const suffix=brand==='muvens'?'MUVENS':'GURIA';
 const token=process.env['META_ADS_'+suffix+'_ACCESS_TOKEN']?.trim();
 const id=process.env['META_ADS_'+suffix+'_ACCOUNT_ID']?.trim().replace(/^act_/,'');
 const version=process.env.META_ADS_GRAPH_VERSION||process.env.INSTAGRAM_GRAPH_VERSION||'v27.0';
 if(!token||!id)return {...base,state:'missing',detail:'Conta de anúncios e token de leitura ainda não configurados.'};
 if(!/^\d{1,32}$/.test(id)||!/^v\d+\.\d+$/.test(version))return {...base,state:'error',detail:'Configuração da conta inválida.'};
 const root='https://graph.facebook.com/'+version+'/act_'+id;
 async function get(path:string,params:Record<string,string>){
  const url=new URL(root+path);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
  try{const res=await fetch(url,{headers:{Authorization:'Bearer '+token},method:'GET',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});const body=await res.json();return res.ok&&!body?.error?body:null;}catch{return null;}
 }
 const account=await get('',{fields:'id,name,currency,account_status'});
 if(account?.id!=='act_'+id||typeof account.name!=='string'||typeof account.currency!=='string'||!/^([A-Z]{3})$/.test(account.currency))return {...base,state:'error',detail:'Não foi possível confirmar a conta de anúncios. Verifique identidade e ads_read.'};
 const fields='spend,impressions,reach,clicks,actions';
 const time_range=JSON.stringify({since,until});
 const [total,campaigns]=await Promise.all([get('/insights',{fields,level:'account',time_range}),get('/insights',{fields:'campaign_id,campaign_name,'+fields,level:'campaign',time_range,limit:'50'})]);
 const rows:Campaign[]=Array.isArray(campaigns?.data)?campaigns.data.flatMap((row:Record<string,unknown>)=>typeof row.campaign_id==='string'&&/^\d{1,32}$/.test(row.campaign_id)&&typeof row.campaign_name==='string'?[{id:row.campaign_id,name:row.campaign_name,metrics:adsMetrics(row)}]:[]):[];
 return {state:'connected',account:{name:account.name,currency:account.currency},since,until,total:Array.isArray(total?.data)&&total.data.length===1?adsMetrics(total.data[0]):undefined,campaigns:rows,partial:!!campaigns?.paging?.next||!Array.isArray(campaigns?.data)||!Array.isArray(total?.data)||total.data.length!==1,detail:!campaigns||!total?'Uma ou mais consultas de métricas não foram retornadas pela Meta.':undefined};
}
