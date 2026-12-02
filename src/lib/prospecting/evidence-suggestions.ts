import {validContactEmail} from './emails';
import type {ScoreEvidence} from './commercial-score';
import type {SiteFindings} from './analysis';
export type EvidenceInput={website?:string|null;source?:string|null;email?:string|null;phone?:string|null;rating?:number|null;reviews_count?:number|null;analyzed_at?:string|null;analysis_error?:string|null;analysis?:{site?:SiteFindings|null}|null};
type Suggestion={key:'digital'|'contact';points:number;reason:string};
export function suggestEvidence(p:EvidenceInput):Suggestion[]{
 const out:Suggestion[]=[];const site=p.analysis?.site;
 if(p.analyzed_at&&!p.analysis_error&&site?.reachable){
  const checks:[boolean|undefined,number,string][]=[
   [site.https,8,'HTTPS'],[site.hasViewport,9,'configuração mobile'],[site.hasMetaDescription,4,'meta description'],
   [site.hasContactForm||site.hasWhatsappLink,8,'formulário ou link de WhatsApp'],
   [typeof site.pageSpeedScore==='number'?site.pageSpeedScore>=50:undefined,6,'PageSpeed móvel >= 50']
  ];
  const observed=checks.filter(x=>typeof x[0]==='boolean');
  if(observed.length>=4){const failures=observed.filter(x=>x[0]===false);const points=failures.reduce((n,x)=>n+x[1],0);
   // Lower bound from observed signals; missing PageSpeed or other channels must not be construed as absence.
   if(points>0)out.push({key:'digital',points,reason:'Sugestão parcial de necessidade digital: '+failures.map(x=>x[2]).join(', ')+' — sinais não encontrados ou abaixo do limiar no site consultado em '+p.analyzed_at.slice(0,10)+'. Outros critérios não avaliados.'});
  }
 }
 const channels=[validContactEmail(p.email)?'e-mail comercial registrado':'',typeof p.phone==='string'&&p.phone.replace(/\D/g,'').length>=10?'telefone registrado':'',site?.reachable&&site.whatsappNumbers?.length?'WhatsApp publicado no site':''].filter(Boolean);
 if(channels.length)out.push({key:'contact',points:5,reason:'Sugestão de alcance: '+channels.join(', ')+'. Disponibilidade e titularidade do canal ainda precisam de confirmação; decisor não presumido.'});
 return out;
}
export function mergeSuggestedEvidence(existing:ScoreEvidence,suggestions:Suggestion[]){
 const next={...existing};const added:Suggestion[]=[];
 for(const item of suggestions){if(next[item.key]!==null)continue;next[item.key]=item.points;added.push(item);}
 if(added.length){const notes=[existing.evidence,...added.map(s=>'[Sugestão automática; revisar] '+s.reason)].filter(Boolean).join('\n');if(notes.length>3000)return {evidence:existing,added:[]};next.evidence=notes;}
 return {evidence:next,added};
}
