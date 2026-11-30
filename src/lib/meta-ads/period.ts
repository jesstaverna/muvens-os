export type AdsPeriod='today'|'yesterday'|'7'|'14'|'28'|'custom';
export function adsPeriod(value:unknown):AdsPeriod{return value==='today'||value==='yesterday'||value==='7'||value==='14'||value==='28'||value==='custom'?value:'7';}
const day=86400000;
function validDate(value:unknown):value is string{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
export function adsRange(period:AdsPeriod,timezone:string,since?:string,until?:string,now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const part=(type:string)=>parts.find(p=>p.type===type)?.value;
 const today=part('year')+'-'+part('month')+'-'+part('day');
 const offset=(n:number)=>new Date(Date.parse(today+'T00:00:00Z')-n*day).toISOString().slice(0,10);
 if(period==='today')return {since:today,until:today};
 if(period==='yesterday')return {since:offset(1),until:offset(1)};
 if(period==='custom'){
  if(!validDate(since)||!validDate(until)||since>until||until>today||Date.parse(until)-Date.parse(since)>89*day)return null;
  return {since,until};
 }
 return {since:offset(Number(period)),until:offset(1)};
}
export function campaignState(value:unknown){return value==='active'||value==='paused'||value==='ended'||value==='other'?value:'all';}
export function classifyCampaign(status:string,stop:string|undefined,now=Date.now()){
 if(status==='ARCHIVED'||status==='DELETED'||(stop&&Number.isFinite(Date.parse(stop))&&Date.parse(stop)<=now))return 'ended';
 if(status==='ACTIVE')return 'active';
 if(status==='PAUSED'||status==='CAMPAIGN_PAUSED')return 'paused';
 return 'other';
}
