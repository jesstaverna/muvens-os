function num(value:unknown):number|undefined{
 if(typeof value!=='number'&&(typeof value!=='string'||!/^\d+(?:\.\d+)?$/.test(value)))return undefined;
 const n=Number(value);return Number.isFinite(n)&&n>=0?n:undefined;
}
function ratio(a:number|undefined,b:number|undefined,factor=1){return a!==undefined&&b!==undefined&&b>0?a/b*factor:undefined;}
export function adsMetrics(raw:Record<string,unknown>){
 const spend=num(raw.spend),impressions=num(raw.impressions),reach=num(raw.reach),clicks=num(raw.clicks);
 // Meta's exact aggregate "lead" action only; do not add overlapping lead categories.
 const actions=Array.isArray(raw.actions)?raw.actions:undefined;
 const matching=actions?.filter(a=>a&&a.action_type==='lead');
 const leads=matching?.length===1?num(matching[0].value):undefined;
 return {spend,impressions,reach,clicks,leads,ctr:ratio(clicks,impressions,100),cpc:ratio(spend,clicks),cpm:ratio(spend,impressions,1000),cpl:ratio(spend,leads)};
}
export type AdsMetrics=ReturnType<typeof adsMetrics>;
