import {INDUSTRIAL_CITIES,INDUSTRIAL_SEGMENTS,isIndustrialCampaign} from './industrial';
export type IndustrialCampaign={id:string;name:string;niche:string;city:string;status:string;auto_weekly:boolean;last_auto_run_at:string|null};
/** Monday midnight in São Paulo (UTC-3), independent of server time zone. */
export function industrialWeek(now:Date){
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 const d=new Date(day+'T03:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString();
}
export function industrialWeekPlan(rows:IndustrialCampaign[],now:Date){
 const start=industrialWeek(now);
 const all=rows.filter(c=>isIndustrialCampaign(c.name)&&(INDUSTRIAL_CITIES as readonly string[]).includes(c.city)&&(INDUSTRIAL_SEGMENTS as readonly string[]).includes(c.niche));
 const active=all.filter(c=>c.auto_weekly&&c.status==='ativa');
 const claimed=all.filter(c=>c.last_auto_run_at&&c.last_auto_run_at>=start).sort((a,b)=>a.last_auto_run_at!.localeCompare(b.last_auto_run_at!));
 const cities=INDUSTRIAL_CITIES.filter(city=>active.some(c=>c.city===city));
 const last=(city:string)=>all.filter(c=>c.city===city).reduce((v,c)=>c.last_auto_run_at&&c.last_auto_run_at>v?c.last_auto_run_at:v,'');
 const city=claimed[0]?.city??[...cities].sort((a,b)=>last(a).localeCompare(last(b))||INDUSTRIAL_CITIES.indexOf(a)-INDUSTRIAL_CITIES.indexOf(b))[0];
 // One campaign per segment; do not replace a claimed campaign with a duplicate.
 const selected=INDUSTRIAL_SEGMENTS.flatMap(niche=>{const group=all.filter(c=>c.city===city&&c.niche===niche);if(group.some(c=>c.last_auto_run_at&&c.last_auto_run_at>=start))return [];const c=active.filter(c=>c.city===city&&c.niche===niche).sort((a,b)=>a.id.localeCompare(b.id))[0];return c?[c]:[];});
 return {start,city:city??null,selected};
}
