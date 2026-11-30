import {diagnosticEvidence} from './diagnostic-evidence';
import type {SiteFindings} from './analysis';
export type DraftInput={name:string;website?:string|null;site?:SiteFindings|null;analyzed:boolean;error?:string|null};
export function consultativeDrafts(p:DraftInput){
 const findings=diagnosticEvidence(p.website,p.site,p.analyzed,p.error);
 const useful=findings.filter(f=>f.level==='review'&&['Presença digital','Mobile','SEO on-page','Indexação','Conversão','Desempenho mobile','Segurança'].includes(f.area));
 return useful.slice(0,3).map(f=>{
 const observation=f.area==='Presença digital'?'Na pesquisa inicial, não encontrei um endereço de site cadastrado. Vocês já possuem um site próprio?': 'Na consulta ao site de vocês, identifiquei um ponto que vale conferir: '+f.evidence;
 return {area:f.area,evidence:f.evidence,action:f.action,subject:p.name+' — uma observação sobre o site',body:['Olá, tudo bem?','','Aqui é da Muvens Agência. Encontrei a '+p.name+' em uma pesquisa de empresas e queria compartilhar uma observação.','',observation,'','Se fizer sentido para vocês, posso compartilhar algumas sugestões de melhoria em um diagnóstico gratuito, sem compromisso. Posso enviar?','','Se não for do interesse de vocês, sem problema, não voltarei a entrar em contato.','Equipe Muvens'].join('\n')};
 });
}
