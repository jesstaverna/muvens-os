import {highScore} from './high-score';
import { normEmail,normPhone } from '@/lib/domain';
import {validContactEmail} from './emails';
export type RadarRow={id:string;name:string;category?:string|null;source:string;status:string;website?:string|null;email?:string|null;phone?:string|null;score?:number|null;analyzed_at?:string|null;analysis_error?:string|null;lead_id?:string|null;analysis?:{site?:{reachable?:boolean;https?:boolean;hasViewport?:boolean;hasContactForm?:boolean;hasWhatsappLink?:boolean;hasMetaDescription?:boolean;pageSpeedScore?:number;whatsappNumbers?:string[]}|null;needs?:{site?:number;convert?:number};need_score?:number;observations?:string[]}|null;prospect_campaigns?:{niche?:string;city?:string}|{niche?:string;city?:string}[]|null};
export type Suppression={email?:string|null;domain?:string|null;phone?:string|null};
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function campaign(p:RadarRow){return Array.isArray(p.prospect_campaigns)?p.prospect_campaigns[0]:p.prospect_campaigns;}
export function accounting(p:RadarRow){return /contab|contador/.test(normalize([p.category,campaign(p)?.niche].filter(Boolean).join(' ')));}
function domain(s:string|undefined|null){if(!s)return null;try{return new URL(/^https?:\/\//i.test(s)?s:'https://'+s).hostname.toLowerCase().replace(/^www\./,'');}catch{return null;}}
export function isSuppressed(p:RadarRow,blocked:Suppression[]){
 const mail=normEmail(p.email),phones=[p.phone,...(p.analysis?.site?.whatsappNumbers??[])].map(normPhone).filter(Boolean);
 const domains=[domain(p.website),mail?.split('@')[1]].filter(Boolean);
 return blocked.some(b=>{const e=normEmail(b.email),ph=normPhone(b.phone),d=b.domain?.trim().toLowerCase().replace(/^www\./,'');return (!!e&&e===mail)|| (!!ph&&phones.includes(ph))|| (!!d&&domains.some(h=>h===d||h?.endsWith('.'+d)));});
}
export function siteEvidence(p:RadarRow){
 if(!p.analyzed_at||p.analysis_error||!p.analysis)return [];
 if(!p.website)return ['Nenhum site cadastrado/encontrado na busca. Confirmar antes do contato.'];
 const s=p.analysis.site;if(!s?.reachable)return []; // falha de acesso não comprova defeito
 const evidence:string[]=[];
 if(s.hasViewport===false)evidence.push('Configuração de adaptação ao celular não encontrada no HTML.');
 if(s.https===false)evidence.push('Página consultada sem HTTPS.');
 if(s.hasContactForm===false&&s.hasWhatsappLink===false)evidence.push('Formulário e link de WhatsApp não encontrados nas páginas verificadas.');
 if(typeof s.pageSpeedScore==='number'&&s.pageSpeedScore<50)evidence.push('PageSpeed móvel: '+s.pageSpeedScore+'/100 na análise.');
 if(s.hasMetaDescription===false)evidence.push('Meta description não encontrada.');
 return evidence;
}
export function priorityCandidates(rows:RadarRow[],blocked:Suppression[],limit=5){
 return rows.filter(p=>highScore(p.score)&&p.source!=='inbound'&&!p.lead_id&&['analisado','aprovado'].includes(p.status)&&accounting(p)&&!isSuppressed(p,blocked))
 .map(p=>({p,evidence:siteEvidence(p),rank:(p.analysis?.needs?.site??0)+(p.analysis?.needs?.convert??0),contact:validContactEmail(p.email)||!!p.phone||!!p.analysis?.site?.whatsappNumbers?.length}))
 .filter(x=>x.evidence.length>0&&x.contact)
 .sort((a,b)=>b.rank-a.rank||(b.p.score??0)-(a.p.score??0)||a.p.id.localeCompare(b.p.id)).slice(0,limit);
}
