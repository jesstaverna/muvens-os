import {readIndustrialReview,industrialReviewResult,savedIndustrialDrafts} from './industrial-review';
import {readIndustrialWhatsapp} from './industrial-whatsapp';
import {readIndustrialSequence,sequenceState,SEQUENCE_LABELS} from './industrial-sequence';
const unknown='não encontrado';
const cell=(v:unknown)=>{let s=String(v??'').trim()||unknown;if(/^[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
export type IndustrialExportRow={name:string;city?:string|null;segment?:string|null;website?:string|null;phone?:string|null;email?:string|null;status:string;scoreEvidence?:unknown;blocked:boolean};
export function industrialCsv(rows:IndustrialExportRow[]){
 const header=['Empresa','Cidade','Segmento','Site','Instagram','Seguidores','LinkedIn empresa','Decisor 1','Cargo 1','LinkedIn 1','Decisor 2','Cargo 2','LinkedIn 2','Telefone comercial público','E-mail comercial','Anúncios Meta ativos','Falha 1','Falha 2','Falha 3','Prioridade 0–10','Qualificação','Status','Conexão LinkedIn','Após aceite','Primeiro contato','D+3','D+7','Sequência','Fontes e evidências','Data da revisão'];
 const lines=rows.map(p=>{
 const r=readIndustrialReview(p.scoreEvidence),q=industrialReviewResult(r),wa=readIndustrialWhatsapp(p.scoreEvidence),s=readIndustrialSequence(p.scoreEvidence);
 const blocked=p.blocked||!!wa?.repliedAt||!!wa?.revokedAt||!!s?.stoppedAt;
 const d=savedIndustrialDrafts(p.name,r,blocked);
 const flaws=r?[r.criteria.visual,r.criteria.bio,r.criteria.landing].map(x=>x.value==='yes'?x.note:unknown):[unknown,unknown,unknown];
 const sources=r?Object.entries(r.criteria).filter(([,v])=>v.source).map(([k,v])=>k+': '+v.source+' — '+v.note).join(' | '):unknown;
 return [p.name,p.city,p.segment,p.website,r?.instagram,r?.followers,r?.linkedin,...[0,1].flatMap(i=>[r?.deciders[i]?.name,r?.deciders[i]?.role,r?.deciders[i]?.linkedin]),p.phone,p.email,r?.criteria.ads.value==='yes'?'não':r?.criteria.ads.value==='no'?'sim':unknown,...flaws,q.score,q.status,p.status,...[0,1,2,3,4].map(i=>d[i]?.text),SEQUENCE_LABELS[sequenceState(s,blocked)],sources,r?.updatedAt];
 });
 return '\uFEFF'+[header,...lines].map(row=>row.map(cell).join(';')).join('\r\n');
}
