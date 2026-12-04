import {emptyIndustrialReview,industrialReviewSchema,type IndustrialReviewData} from './industrial-review';
import {classifyEmail,validContactEmail} from './emails';
import {industrialSuggestions} from './industrial-suggestions';
import type {SiteFindings} from './analysis';
export type IndustrialPageEvidence={url:string;text:string};
export type AgentMeta={attemptedAt:string;state:'running'|'done'|'partial';mode:'site'|'research';summary?:string;sources?:{url:string;title:string}[];reason?:string};
export function readAgentMeta(raw:unknown):AgentMeta|null{
 const v=(raw&&typeof raw==='object'?(raw as Record<string,unknown>).industrialAgent:null) as AgentMeta|null;
 return v&&typeof v.attemptedAt==='string'&&Number.isFinite(Date.parse(v.attemptedAt))&&['running','done','partial'].includes(v.state)?v:null;
}
export function publicHttp(raw:unknown):string{
 if(typeof raw!=='string'||raw.length>1000)return '';
 try{const u=new URL(raw);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password&&u.hostname.includes('.')?u.href:'';}catch{return '';}
}
function domain(raw:string){try{return new URL(raw).hostname.toLowerCase().replace(/^www\./,'');}catch{return '';}}
export function sameCompanySite(a:string,b:string){const x=domain(a),y=domain(b);return !!x&&!!y&&(x===y||x.endsWith('.'+y)||y.endsWith('.'+x));}
const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function pageText(html:string){return html.replace(/<(script|style|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<!--[\s\S]*?-->/g,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/\s+/g,' ').trim().slice(0,30000);}
const ownCount=/(?:contamos com|nossa equipe (?:é composta por|tem)|nosso quadro (?:é composto por|tem))\s+(\d{2,6})\s+(?:funcionários|colaboradores|empregados)\b/i;
const manufacture=/(?:fabricamos|somos fabricantes|especializad[ao]s? na fabricação|especialista na fabricação|fabricação própria)\b[^.!?]{0,110}/i;
export function applySiteEvidence(saved:IndustrialReviewData|null,site:SiteFindings|null,website:string|null,city:string,now=new Date()){
 const existing=saved??emptyIndustrialReview();const source=publicHttp(site?.finalUrl??website);
 if(!site?.reachable||!source||!website||!sameCompanySite(source,website))return existing;
 const r=industrialSuggestions(saved,site,website).review;
 const set=(k:keyof IndustrialReviewData['criteria'],value:'yes'|'no',url:string,note:string)=>{if(r.criteria[k].value==='unknown'&&!existing.criteria[k].source&&publicHttp(url))r.criteria[k]={value,source:publicHttp(url),note:note.slice(0,500)};};
 const pages=(site.industrialPages??[]).filter(p=>publicHttp(p.url)&&sameCompanySite(p.url,website));
 for(const p of pages){
  const match=p.text.match(ownCount);
  if(match&&!r.employees&&r.criteria.size.value==='unknown'&&!existing.criteria.size.source){const n=Number(match[1]);r.employees=String(n)+' (declarado no site)';set('size',n>=20&&n<=300?'yes':'no',p.url,'Declaração da própria empresa: '+match[0]);}
  const m=p.text.match(manufacture),area=norm(city.split(',')[0].trim());
  if(m&&area&&norm(p.text).includes(area)&&/\bind[uú]stri(?:a|al|ais|as)\b/i.test(p.text)&&/\b(?:m[aá]quinas|equipamentos|autope[cç]as|metal[uú]rgic[ao]|usinagem|componentes met[aá]licos|estruturas met[aá]licas)\b/i.test(m[0])){
   set('b2b','yes',p.url,'Site próprio apresenta fabricação industrial e referência à cidade '+city+': '+m[0].trim());
   if(!r.fact&&!r.factSource){r.fact=('que o site apresenta '+m[0].trim()).slice(0,110);r.factSource=publicHttp(p.url);}
  }
 }
 const contact=(site.contacts??[]).find(c=>validContactEmail(c.email)&&['comercial','geral','marketing','diretoria'].includes(classifyEmail(c.email))&&publicHttp(c.page??source)&&sameCompanySite(c.page??source,website));
 if(contact)set('contact','yes',contact.page??source,'Canal comercial publicado no site: '+contact.email+'. Não implica consentimento.');
 else if(site.hasWhatsappLink&&site.whatsappNumbers?.length)set('contact','yes',source,'Link e número de WhatsApp publicados na página principal. Não implica consentimento.');
 if(!r.observation&&!r.observationSource&&site.hasViewport===false){r.observation='A configuração de adaptação para celular não foi encontrada no HTML da página consultada.';r.observationSource=source;}
 r.updatedAt=now.toISOString();const parsed=industrialReviewSchema.safeParse(r);return parsed.success?parsed.data:existing;
}
