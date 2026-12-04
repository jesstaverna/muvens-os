import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {analyzeSite} from '@/integrations/site-analyzer';
import {INDUSTRIAL_PREFIX} from './industrial';
import {readIndustrialReview,industrialReviewResult} from './industrial-review';
import {readAgentMeta,applySiteEvidence,sameCompanySite,type AgentMeta} from './industrial-agent';
import {industrialResearchConfigured,researchIndustrialCompany} from './industrial-research';
import {patchQualification} from './qualification-store';
import {runPool} from './pool';
import {isSuppressed,type RadarRow,type Suppression} from './consultative';
import {validContactEmail,classifyEmail} from './emails';
import {persistIndustrialDiagnostic} from './industrial-diagnostic';
const WEEK=7*86400000;
export async function runIndustrialAgent(db:SupabaseClient,limit=8,now=new Date(),onlyId?:string){
 const [campaigns,block]=await Promise.all([db.from('prospect_campaigns').select('id,city').like('name',INDUSTRIAL_PREFIX+'%').limit(1000),db.from('suppression_list').select('email,domain,phone').limit(1000)]);
 if(campaigns.error||block.error||(campaigns.data??[]).length>=1000||(block.data??[]).length>=1000)throw Error('Dados de qualificação indisponíveis');
 const ids=(campaigns.data??[]).map(c=>c.id);
 if(!ids.length)return {processed:0,updated:0,diagnostics:0,failed:0,remaining:0};
 let query=db.from('prospects').select('id,name,category,website,email,phone,status,source,lead_id,campaign_id,analyzed_at,prospect_qualifications(score_evidence,fit,interest,next_action)').in('campaign_id',ids).in('status',['novo','analisado','aprovado']).is('lead_id',null).neq('source','inbound').order('created_at',{ascending:false}).limit(500);
 if(onlyId)query=query.eq('id',onlyId);
 const res=await query;
 if(res.error)throw Error('Fila industrial indisponível');
 const external=industrialResearchConfigured();
 const pending=(res.data??[]).map(p=>{const q=Array.isArray(p.prospect_qualifications)?p.prospect_qualifications[0]:p.prospect_qualifications;return {p,q,meta:readAgentMeta(q?.score_evidence)};}).filter(({p,q,meta})=>{
  const status=industrialReviewResult(readIndustrialReview(q?.score_evidence)).status;
  return status!=='fora do perfil'&&q?.fit!=='poor'&&!['interested','not_now','not_interested'].includes(q?.interest??'')&&q?.next_action!=='none'&&!isSuppressed(p as RadarRow,(block.data??[]) as Suppression[])&&(!meta||now.getTime()-Date.parse(meta.attemptedAt)>=WEEK||(meta.state!=='running'&&(!!onlyId||(!p.analyzed_at&&!(meta as AgentMeta&{diagnosticAttempted?:boolean}).diagnosticAttempted)))||(external&&meta.mode==='site'&&meta.state!=='running'));
 }).sort((a,b)=>Date.parse(a.meta?.attemptedAt??'1970-01-01')-Date.parse(b.meta?.attemptedAt??'1970-01-01'));
 const chosen=pending.slice(0,Math.min(8,Math.max(1,limit)));
 let diagnostics=0;
 const {results,skipped}=await runPool(chosen,3,async({p,meta})=>{
  const attempt=now.toISOString(),mode=external?'research':'site';
  let reserved=false;
  const claim=await patchQualification(db,p.id,null,{},previous=>{const old=readAgentMeta(previous);if((old?.attemptedAt??'')!==(meta?.attemptedAt??''))return previous;reserved=true;return {...previous,industrialAgent:{attemptedAt:attempt,state:'running',mode}};});
  if(!claim||!reserved)return false;
  const city=(campaigns.data??[]).find(c=>c.id===p.campaign_id)?.city??'';
  let state:AgentMeta={attemptedAt:attempt,state:'done',mode};
  let site:Awaited<ReturnType<typeof analyzeSite>>|null=null;
  try{
   if(p.website)site=await analyzeSite(p.website,{industrial:true,timeoutMs:5000,maxRedirects:2});
   if(!site?.reachable)state={...state,state:'partial',reason:p.website?'Site indisponível durante a consulta.':'Site ainda não encontrado.'};
   if(external){try{const research=await researchIndustrialCompany({name:p.name,website:p.website,city,category:p.category});if(research)state={...state,...research};}catch{state={...state,state:'partial',reason:'Pesquisa externa indisponível; evidências do site preservadas.'};}}
   // Capture only a public commercial mailbox on the company's own domain. Never overwrite an existing one.
   if(!p.email&&p.website&&site?.reachable&&site.finalUrl&&sameCompanySite(site.finalUrl,p.website)){
    const email=site.contacts?.find(c=>validContactEmail(c.email)&&['comercial','geral','marketing','diretoria'].includes(classifyEmail(c.email))&&sameCompanySite(c.page??site!.finalUrl!,p.website!))?.email;
    if(email)await db.from('prospects').update({email}).eq('id',p.id).is('email',null).in('status',['novo','analisado','aprovado']).is('lead_id',null);
   }
   const fresh=await db.from('prospects').select('id').eq('id',p.id).in('status',['novo','analisado','aprovado']).is('lead_id',null).maybeSingle();
   if(fresh.error||!fresh.data)return false;
   const diagnostic=await persistIndustrialDiagnostic(db,p.id,site,now);
   if(diagnostic)diagnostics++;
   if(!diagnostic)state={...state,state:'partial',reason:state.reason??'Diagnóstico técnico não concluído; critérios verificáveis preservados.'};
   const completed={...state,diagnosticAttempted:true};
   let applied=false;
   for(let n=0;n<3&&!applied;n++){
    let same=false;
    const ok=await patchQualification(db,p.id,null,{},previous=>{if(readAgentMeta(previous)?.attemptedAt!==attempt)return previous;same=true;const review=applySiteEvidence(readIndustrialReview(previous),site,p.website,city,now);return {...previous,industrial:review,industrialAgent:completed};});
    applied=ok&&same;
   }
   return applied;
  }catch{await patchQualification(db,p.id,null,{},previous=>readAgentMeta(previous)?.attemptedAt===attempt?{...previous,industrialAgent:{...state,state:'partial',reason:'Falha durante a análise; revisar na próxima execução.'}}:previous).catch(()=>false);return false;}
 },100000);
 return {processed:results.length,updated:results.filter(Boolean).length,failed:results.filter(v=>!v).length,diagnostics,remaining:Math.max(0,pending.length-results.length),skipped:skipped.length,external};
}
