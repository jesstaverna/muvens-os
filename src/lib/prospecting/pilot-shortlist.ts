import {isSuppressed,type RadarRow,type Suppression} from './consultative';
export function pilotShortlist(rows:RadarRow[],blocked:Suppression[],min:number,limit=10){
 if(!Number.isInteger(min)||min<61||min>100)return [];
 return rows.filter(p=>!!p.pilot_run_id&&p.source==='google_maps'&&!p.lead_id&&['analisado','aprovado'].includes(p.status)&&!!p.analyzed_at&&!p.analysis_error&&!!p.analysis&&typeof p.score==='number'&&p.score>=min&&!isSuppressed(p,blocked)).sort((a,b)=>(b.score??0)-(a.score??0)||a.id.localeCompare(b.id)).slice(0,limit);
}
