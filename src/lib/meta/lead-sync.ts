import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {intakeLead} from '@/lib/leads/intake';
import {fetchFormName,fetchGraphLead,formInScope,metaLeadToRaw,listFormLeadIds,syncFormIds} from './lead-ads';
export async function processMetaLead(db:SupabaseClient,ev:{leadgenId:string;pageId:string|null;formId:string},token:string,base:string,formName:string|null){
 if(!formInScope(ev.formId,formName))return {ok:false as const,error:'form_out_of_scope'};
 const previous=await db.from('meta_lead_events').select('id,status,attempts,lead_id').eq('leadgen_id',ev.leadgenId).maybeSingle();
 if(previous.error)return {ok:false as const,error:'event_read'};
 if(previous.data&&['processado','duplicado'].includes(previous.data.status))return {ok:true as const,duplicate:true,leadId:previous.data.lead_id};
 const save=previous.data?await db.from('meta_lead_events').update({attempts:previous.data.attempts+1}).eq('id',previous.data.id):await db.from('meta_lead_events').upsert({leadgen_id:ev.leadgenId,page_id:ev.pageId,form_id:ev.formId},{onConflict:'leadgen_id',ignoreDuplicates:true});
 if(save.error)return {ok:false as const,error:'event_write'};
 const mark=(status:string,extra:Record<string,unknown>)=>db.from('meta_lead_events').update({status,processed_at:new Date().toISOString(),...extra}).eq('leadgen_id',ev.leadgenId);
 const g=await fetchGraphLead(ev.leadgenId,token);
 if(!g.ok){await mark('erro',{error:'Graph API '+g.status});return {ok:false as const,error:'Graph API '+g.status};}
 if(g.lead.form_id&&g.lead.form_id!==ev.formId){await mark('erro',{error:'form_mismatch'});return {ok:false as const,error:'form_mismatch'};}
 const raw=metaLeadToRaw({...g.lead,form_id:ev.formId},{formName});
 if(!raw){await mark('erro',{error:'invalid_lead'});return {ok:false as const,error:'invalid_lead'};}
 try{
  const r=await intakeLead(db,raw,base);
  if(!r.ok||!r.leadId){await mark('erro',{error:'intake_failed'});return {ok:false as const,error:'intake_failed'};}
  const done=await mark(r.duplicate?'duplicado':'processado',{lead_id:r.leadId,error:null});
  return done.error?{ok:false as const,error:'event_write'}:{ok:true as const,duplicate:!!r.duplicate,leadId:r.leadId};
 }catch{await mark('erro',{error:'intake_exception'});return {ok:false as const,error:'intake_exception'};}
}
export async function syncMetaLeads(db:SupabaseClient,base:string){
 const token=process.env.META_LEADS_PAGE_ACCESS_TOKEN;
 if(!token)return {ok:false,imported:0,duplicates:0,errors:['Token da Página não configurado'],incomplete:false};
 let imported=0,duplicates=0,incomplete=false;const errors:string[]=[];const deadline=Date.now()+45000;
 for(const formId of syncFormIds()){
  if(Date.now()>deadline){incomplete=true;break;}
  const name=await fetchFormName(formId,token);
  const listed=await listFormLeadIds(formId,token);
  if(!listed.ok){errors.push('Formulário '+formId+': Graph API '+listed.status);continue;}
  incomplete=incomplete||listed.incomplete;
  const previous=listed.ids.length?await db.from('meta_lead_events').select('leadgen_id,status').in('leadgen_id',listed.ids):{data:[],error:null};
  if(previous.error){errors.push('Histórico indisponível');continue;}
  const completed=new Set((previous.data??[]).filter(x=>['processado','duplicado'].includes(x.status)).map(x=>x.leadgen_id));
  for(const id of listed.ids){
   if(completed.has(id)){duplicates++;continue;}
   if(Date.now()>deadline){incomplete=true;break;}
   const r=await processMetaLead(db,{leadgenId:id,pageId:'126146367252882',formId},token,base,name);
   if(r.ok){if(r.duplicate)duplicates++;else imported++;}else errors.push(r.error);
  }
 }
 return {ok:errors.length===0&&!incomplete,imported,duplicates,errors:[...new Set(errors)].slice(0,10),incomplete};
}
