import 'server-only';
import {adsMonth,exactParanaGeo,parseAdsMetrics,type marketSyncPlan} from '@/lib/google-ads-market';
const REQUIRED=['GOOGLE_ADS_CLIENT_ID','GOOGLE_ADS_CLIENT_SECRET','GOOGLE_ADS_REFRESH_TOKEN','GOOGLE_ADS_DEVELOPER_TOKEN','GOOGLE_ADS_CUSTOMER_ID','GOOGLE_ADS_MARKET_ACTOR_ID'] as const;
export function adsMarketStatus(){return {configured:REQUIRED.every(k=>!!process.env[k]),enabled:process.env.GOOGLE_ADS_MARKET_SYNC_ENABLED==='1'};}
const id=(s:string|undefined)=>{const n=s?.replace(/-/g,'')??'';if(!/^\d{10}$/.test(n))throw Error('Identificador Google Ads inválido');return n;};
const apiVersion='v26';
export async function fetchMarketMetrics(plan:NonNullable<ReturnType<typeof marketSyncPlan>>){
 const c=id(process.env.GOOGLE_ADS_CUSTOMER_ID),manager=process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID;
 const res=await fetch('https://oauth2.googleapis.com/token',{method:'POST',signal:AbortSignal.timeout(8000),headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:process.env.GOOGLE_ADS_CLIENT_ID!,client_secret:process.env.GOOGLE_ADS_CLIENT_SECRET!,refresh_token:process.env.GOOGLE_ADS_REFRESH_TOKEN!,grant_type:'refresh_token'})});
 if(!res.ok)throw Error('OAuth Google Ads: HTTP '+res.status);
 const token=(await res.json() as {access_token?:string}).access_token;if(!token)throw Error('OAuth sem token');
 const post=async(path:string,body:object)=>{const r=await fetch('https://googleads.googleapis.com/'+apiVersion+'/customers/'+c+path,{method:'POST',signal:AbortSignal.timeout(10000),headers:{authorization:'Bearer '+token,'developer-token':process.env.GOOGLE_ADS_DEVELOPER_TOKEN!,'content-type':'application/json',...(manager?{'login-customer-id':id(manager)}:{})},body:JSON.stringify(body)});if(!r.ok)throw Error('Google Ads: HTTP '+r.status);return r.json();};
 const account=await post('/googleAds:search',{query:'SELECT customer.currency_code FROM customer LIMIT 1'});
 const currency=account.results?.[0]?.customer?.currencyCode;if(typeof currency!=='string')throw Error('Moeda da conta não confirmada');
 const city=plan.region.split('/')[0].replace(/'/g,"\\'");
 const geo=await post('/googleAds:search',{query:"SELECT geo_target_constant.resource_name, geo_target_constant.canonical_name, geo_target_constant.country_code, geo_target_constant.status, geo_target_constant.target_type FROM geo_target_constant WHERE geo_target_constant.country_code = 'BR' AND geo_target_constant.name = '"+city+"' LIMIT 100"});
 const target=exactParanaGeo(geo,plan.region);if(!target)throw Error('Município não confirmado no catálogo Google Ads');
 const metrics=await post(':generateKeywordHistoricalMetrics',{keywords:plan.keywords,geoTargetConstants:[target],language:'languageConstants/1014',keywordPlanNetwork:'GOOGLE_SEARCH',historicalMetricsOptions:{yearMonthRange:{start:adsMonth(plan.startMonth),end:adsMonth(plan.endMonth)}}});
 return parseAdsMetrics(metrics,plan,currency);
}
