import type {SiteFindings} from './analysis';
import {validContactEmail} from './emails';
import {emptyIndustrialReview,industrialReviewSchema,type IndustrialReviewData} from './industrial-review';
const publicUrl=(s:string|undefined|null)=>{try{const u=new URL(s??'');return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password&&u.hostname.includes('.')?u.href:'';}catch{return '';}};
/** Suggestions only. Link discovery is not verification of a public social profile. */
export function industrialSuggestions(saved:IndustrialReviewData|null,site:SiteFindings|null|undefined,website?:string|null){
 const r=saved?structuredClone(saved):emptyIndustrialReview();const added:string[]=[];
 const source=publicUrl(site?.finalUrl??website);
 if(!site?.reachable||!source)return {review:r,added};
 const ig=publicUrl(site.socials?.instagram),li=publicUrl(site.socials?.linkedin);
 if(!r.instagram&&ig&&/^(www\.)?instagram\.com$/i.test(new URL(ig).hostname)&&!r.criteria.instagram.source&&r.criteria.instagram.value==='unknown'){
  r.instagram=ig;r.criteria.instagram={value:'unknown',source,note:'Link para Instagram encontrado no site. Confirmar perfil e acesso público.'};added.push('Instagram indicado no site');
 }
 if(!r.linkedin&&li&&/(^|\.)linkedin\.com$/i.test(new URL(li).hostname)&&new URL(li).pathname.startsWith('/company/')){r.linkedin=li;added.push('LinkedIn da empresa indicado no site');}
 if(r.criteria.contact.value==='unknown'&&!r.criteria.contact.source&&((site.emails??[]).some(validContactEmail)||!!site.whatsappNumbers?.length)){
  r.criteria.contact={value:'unknown',source,note:'E-mail ou link de WhatsApp publicado no site. Confirmar canal comercial; não implica autorização para envio.'};added.push('Canal de contato publicado');
 }
 if(!r.observation&&!r.observationSource&&site.hasMetaDescription===false){r.observation='Meta description não encontrada no HTML da página consultada';r.observationSource=source;added.push('Observação de SEO');}
 const parsed=industrialReviewSchema.safeParse(r);return parsed.success?{review:parsed.data,added}:{review:saved??emptyIndustrialReview(),added:[]};
}
