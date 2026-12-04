import type {SupabaseClient} from '@supabase/supabase-js';
import {scoreProspect,type SiteFindings} from './analysis';
import {sameCompanySite} from './industrial-agent';
import {validContactEmail} from './emails';
export function industrialDiagnostic(p:{website?:string|null;email?:string|null;phone?:string|null;rating?:number|null;reviews_count?:number|null},site:SiteFindings|null,old:Record<string,unknown>={},now=new Date()){
 // Failed access or a third-party redirect does not prove a weak website.
 if(!p.website||!site?.reachable||!site.finalUrl||!sameCompanySite(site.finalUrl,p.website))return null;
 const {industrialPages:_,...publicSite}=site;void _;
 const scored=scoreProspect({hasWebsite:true,site:publicSite,rating:p.rating??null,reviews:p.reviews_count??null,contact:{email:validContactEmail(p.email)?p.email:null,phone:p.phone}});
 return {analysis:{...old,site:publicSite,reasons:[...scored.reasons,...scored.contactReasons],need_score:scored.need,needs:scored.buckets,contact_bonus:scored.contactBonus,observations:scored.observations,visual:old.visual??{status:'pendente',note:'Identidade visual e feed precisam de verificação. Favicon e imagem de compartilhamento são apenas sinais técnicos.'},analyzed_with:'regras-v5',industrial_diagnostic:true},score:scored.score,recommended_service:scored.service,analyzed_at:now.toISOString(),analysis_error:null};
}
export async function persistIndustrialDiagnostic(db:SupabaseClient,id:string,site:SiteFindings|null,now=new Date()){
 const r=await db.from('prospects').select('id,website,email,phone,rating,reviews_count,status,updated_at,analysis,analyzed_at,lead_id').eq('id',id).in('status',['novo','analisado','aprovado']).is('lead_id',null).maybeSingle();
 if(r.error||!r.data)return false;
 const p=r.data;
 const old=p.analysis&&typeof p.analysis==='object'&&!Array.isArray(p.analysis)?p.analysis as Record<string,unknown>:{};
 const result=industrialDiagnostic(p,site,old,now);
 if(!result){
  // Keep a valid earlier diagnosis if the new site check fails.
  if(p.analyzed_at&&old.site)return false;
  await db.from('prospects').update({analysis_error:p.website?'Site indisponível ou redirecionado na consulta. Diagnóstico pendente.':'Site ainda não localizado. Diagnóstico pendente.'}).eq('id',id).eq('updated_at',p.updated_at).in('status',['novo','analisado','aprovado']).is('lead_id',null);
  return false;
 }
 const u=await db.from('prospects').update({...result,...(p.status==='novo'?{status:'analisado'}:{})}).eq('id',id).eq('updated_at',p.updated_at).in('status',['novo','analisado','aprovado']).is('lead_id',null).select('id').maybeSingle();
 return !u.error&&!!u.data;
}
