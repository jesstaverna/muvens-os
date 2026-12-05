'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { flash, requireModule } from '@/lib/session';
import { normEmail, normPhone } from '@/lib/domain';

const num = z.preprocess((v) => (v === '' || v == null ? null : Number(String(v).replace(/\./g, '').replace(',', '.'))), z.number().min(0).nullable());
const text = z.preprocess((v) => (typeof v === 'string' && v.trim() ? v.trim() : null), z.string().max(2000).nullable());

const leadSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome do lead').max(200),
  company: text, phone: text, whatsapp: text, email: z.preprocess((v) => (typeof v === 'string' && v.trim() ? v.trim() : null), z.string().email('E-mail inválido').nullable()),
  segment: text, source: text, service_interest: text,
  estimated_investment: num, potential_value: z.preprocess((v) => (v === '' || v == null ? 0 : Number(String(v).replace(/\./g, '').replace(',', '.'))), z.number().min(0)),
  owner_id: z.preprocess((v) => v || null, z.string().uuid().nullable()),
  stage_id: z.string().uuid('Escolha a etapa'),
  notes: text, next_action: text,
  next_action_at: z.preprocess((v) => (v ? new Date(String(v)).toISOString() : null), z.string().nullable()),
});

function parseLead(fd: FormData) {
  const r = leadSchema.safeParse(Object.fromEntries(fd));
  return r;
}

/** Encontra o lead que causou a violação de unicidade para orientar o usuário. */
async function findDuplicate(supabase: Awaited<ReturnType<typeof requireModule>>['supabase'], email: string | null, phone: string | null) {
  const e = normEmail(email), p = normPhone(phone);
  const ors = [e && `email_norm.eq.${e}`, p && `phone_norm.eq.${p}`].filter(Boolean).join(',');
  if (!ors) return null;
  const { data } = await supabase.from('leads').select('id, name').or(ors).limit(1);
  return data?.[0] ?? null;
}

export async function createLead(fd: FormData) {
  const { supabase, profile } = await requireModule('crm');
  const r = parseLead(fd);
  if (!r.success) flash('/crm/novo', 'err', r.error.issues[0].message);
  const v = r.data;
  if (!v.email && !v.phone && !v.whatsapp) flash('/crm/novo', 'err', 'Informe ao menos e-mail, telefone ou WhatsApp.');
  const { data, error } = await supabase.from('leads').insert({ ...v, created_by: profile.id }).select('id').single();
  if (error) {
    if (error.code === '23505') {
      const dup = await findDuplicate(supabase, v.email, v.whatsapp ?? v.phone);
      if (dup) flash(`/crm/${dup.id}`, 'err', `Contato duplicado: já existe o lead "${dup.name}".`);
      flash('/crm/novo', 'err', 'Já existe um lead com este e-mail ou telefone.');
    }
    flash('/crm/novo', 'err', 'Não foi possível salvar o lead.');
  }
  revalidatePath('/crm');
  flash(`/crm/${data!.id}`, 'ok', 'Lead criado.');
}

export type InlineLeadActionResult={ok:boolean;message:string};

/** Mesma validação e escrita para página tradicional e janela do CRM. */
async function persistLeadEdit(id:string,fd:FormData):Promise<InlineLeadActionResult>{
  const {supabase}=await requireModule('crm');
  if(!z.string().uuid().safeParse(id).success)
    return {ok:false,message:'Lead inválido.'};
  const {data:current,error:currentError}=await supabase.from('leads')
    .select('stage_id').eq('id',id).maybeSingle();
  if(currentError||!current)return {ok:false,message:'Lead não encontrado.'};
  fd.set('stage_id',current.stage_id);
  const r=parseLead(fd);
  if(!r.success)return {ok:false,message:r.error.issues[0].message};
  const {stage_id:_stage,...patch}=r.data;
  const {error}=await supabase.from('leads').update(patch).eq('id',id);
  if(error){
    return {ok:false,message:error.code==='23505'
      ?'Outro lead já usa este e-mail ou telefone.'
      :error.code==='23514'
        ?'Confira os dados e as regras do funil antes de salvar.'
        :'Não foi possível salvar.'};
  }
  revalidatePath('/crm');
  revalidatePath('/crm/'+id);
  return {ok:true,message:'Lead atualizado.'};
}

export async function updateLead(id:string,fd:FormData){
  const result=await persistLeadEdit(id,fd);
  flash(result.ok?'/crm/'+id:'/crm/'+id,result.ok?'ok':'err',result.message);
}

/** No modal, retorna feedback sem redirecionar para fora do Kanban. */
export async function updateLeadInline(id:string,fd:FormData):Promise<InlineLeadActionResult>{
  return persistLeadEdit(id,fd);
}

/** Usado pelo Kanban (arrastar) e pelo seletor de etapa. Retorna mensagem de erro ou null. */
export async function moveLead(id: string, stageId: string, lostReason?: string): Promise<string | null> {
  const { supabase } = await requireModule('crm');
  if(!z.string().uuid().safeParse(id).success||!z.string().uuid().safeParse(stageId).success)return 'Etapa ou lead inválido.';
  const {data:stage,error:stageError}=await supabase.from('pipeline_stages').select('id,kind').eq('id',stageId).eq('active',true).maybeSingle();
  if(stageError||!stage)return 'Etapa indisponível.';
  if(stage.kind==='lost'&&!lostReason?.trim())return 'Informe o motivo da perda.';
  const patch: Record<string, unknown> = { stage_id: stageId };
  if (lostReason) patch.lost_reason = lostReason.trim();
  const { data,error } = await supabase.from('leads').update(patch).eq('id', id).select('id').maybeSingle();
  if (error||!data) return error?.code === '23514' ? 'Informe o motivo da perda.' : 'Não foi possível mover o lead.';
  revalidatePath('/crm');
  revalidatePath(`/crm/${id}`);
  return null;
}

async function persistInteraction(leadId:string,fd:FormData):Promise<InlineLeadActionResult>{
  const {supabase,profile}=await requireModule('crm');
  if(!z.string().uuid().safeParse(leadId).success)
    return {ok:false,message:'Lead inválido.'};
  const content=String(fd.get('content')??'').trim();
  const kind=String(fd.get('kind')??'nota');
  if(!content||content.length>2000)return {ok:false,message:'Escreva um registro com até 2.000 caracteres.'};
  if(!['nota','ligacao','whatsapp','email','reuniao'].includes(kind))
    return {ok:false,message:'Tipo de interação inválido.'};
  const {error}=await supabase.from('lead_interactions')
    .insert({lead_id:leadId,kind,content,created_by:profile.id});
  if(error)return {ok:false,message:'Não foi possível registrar.'};
  revalidatePath('/crm');
  revalidatePath('/crm/'+leadId);
  return {ok:true,message:'Registro adicionado ao histórico.'};
}

export async function addInteraction(leadId:string,fd:FormData){
  const result=await persistInteraction(leadId,fd);
  flash('/crm/'+leadId,result.ok?'ok':'err',result.message);
}

export async function addInteractionInline(leadId:string,fd:FormData):Promise<InlineLeadActionResult>{
  return persistInteraction(leadId,fd);
}

async function persistReminder(leadId:string,fd:FormData):Promise<InlineLeadActionResult>{
  const {supabase,profile}=await requireModule('crm');
  if(!z.string().uuid().safeParse(leadId).success)
    return {ok:false,message:'Lead inválido.'};
  const title=String(fd.get('title')??'').trim();
  const due=String(fd.get('due_at')??'');
  const dueDate=new Date(due);
  if(!title||title.length>200||!due||!Number.isFinite(dueDate.valueOf()))
    return {ok:false,message:'Informe título válido e data do lembrete.'};
  const {error}=await supabase.from('lead_reminders')
    .insert({lead_id:leadId,title,due_at:dueDate.toISOString(),assigned_to:profile.id,created_by:profile.id});
  if(error)return {ok:false,message:'Não foi possível criar o lembrete.'};
  revalidatePath('/crm');
  revalidatePath('/crm/'+leadId);
  return {ok:true,message:'Lembrete criado.'};
}

export async function addReminder(leadId:string,fd:FormData){
  const result=await persistReminder(leadId,fd);
  flash('/crm/'+leadId,result.ok?'ok':'err',result.message);
}

export async function addReminderInline(leadId:string,fd:FormData):Promise<InlineLeadActionResult>{
  return persistReminder(leadId,fd);
}

async function persistReminderCompletion(leadId:string,reminderId:string):Promise<InlineLeadActionResult>{
  const {supabase}=await requireModule('crm');
  if(!z.string().uuid().safeParse(leadId).success||
     !z.string().uuid().safeParse(reminderId).success)
    return {ok:false,message:'Lembrete inválido.'};
  const {data,error}=await supabase.from('lead_reminders')
    .update({done_at:new Date().toISOString()})
    .eq('id',reminderId).eq('lead_id',leadId).is('done_at',null)
    .select('id').maybeSingle();
  if(error||!data)return {ok:false,message:'O lembrete já foi concluído ou não está disponível.'};
  revalidatePath('/crm');
  revalidatePath('/crm/'+leadId);
  return {ok:true,message:'Lembrete concluído.'};
}

export async function completeReminder(leadId:string,reminderId:string){
  await persistReminderCompletion(leadId,reminderId);
  redirect('/crm/'+leadId);
}

export async function completeReminderInline(leadId:string,reminderId:string):Promise<InlineLeadActionResult>{
  return persistReminderCompletion(leadId,reminderId);
}

/** Admin-only deletion of an unconverted lead. Proposals and client records are protected. */
export async function deleteLead(id: string, fd: FormData) {
  const { supabase, profile } = await requireModule('crm');
  if (!z.string().uuid().safeParse(id).success) flash('/crm', 'err', 'Lead inválido.');
  if (profile.role !== 'admin') flash('/crm', 'err', 'Somente administradores podem excluir leads.');
  if (fd.get('confirm') !== 'on') flash(`/crm/${id}`, 'err', 'Confirme a exclusão do lead.');
  const { data: lead, error: readError } = await supabase.from('leads').select('id, client_id, pipeline_stages(kind)').eq('id', id).maybeSingle();
  if (readError || !lead) flash('/crm', 'err', 'Lead não encontrado.');
  const stage = Array.isArray(lead.pipeline_stages) ? lead.pipeline_stages[0] : lead.pipeline_stages;
  if (lead.client_id || stage?.kind === 'won') flash(`/crm/${id}`, 'err', 'Leads convertidos não podem ser excluídos por aqui.');
  const { count, error: proposalError } = await supabase.from('proposals').select('id', { count: 'exact', head: true }).eq('lead_id', id);
  if (proposalError || count === null) flash(`/crm/${id}`, 'err', 'Não foi possível verificar propostas vinculadas.');
  if (count > 0) flash(`/crm/${id}`, 'err', 'Este lead possui propostas vinculadas. Preserve seu histórico.');
  const { data: deleted, error } = await supabase.from('leads').delete().eq('id', id).is('client_id', null).select('id').maybeSingle();
  if (error || !deleted) flash(`/crm/${id}`, 'err', 'Não foi possível excluir o lead.');
  revalidatePath('/crm');
  flash('/crm', 'ok', 'Lead excluído.');
}

export async function syncMetaNow(){
 const {profile}=await requireModule('crm');
 if(profile.role!=='admin')flash('/crm','err','Apenas administradores podem sincronizar.');
 const {createAdminClient}=await import('@/lib/supabase/admin');
 const {syncMetaLeads}=await import('@/lib/meta/lead-sync');
 const {appUrl}=await import('@/lib/app-url');
 const r=await syncMetaLeads(createAdminClient(),appUrl());
 revalidatePath('/crm');
 flash('/crm?origin=meta_gmn',r.ok?'ok':'err',r.ok?'Meta sincronizada: '+r.imported+' novos, '+r.duplicates+' já existentes.':'Sincronização parcial: '+(r.errors.join('; ')||'limite de execução; confira a próxima sincronização.'));
}


/** Creates or updates the existing linked GMN report without sending any messages. */
export async function saveGmnDiagnostic(id:string,fd:FormData):Promise<InlineLeadActionResult>{
 const {supabase,profile}=await requireModule('crm');
 if(!z.string().uuid().safeParse(id).success||!['admin','comercial'].includes(profile.role))return {ok:false,message:'Sem permissão para criar diagnóstico.'};
 const schema=z.object({situation:z.string().trim().min(5).max(500),findings:z.string().trim().min(5).max(2000),recommendations:z.string().trim().min(5).max(2000),profileUrl:z.union([z.literal(''),z.string().url().max(1000)]).refine(v=>!v||v.startsWith('https://')||v.startsWith('http://'),'Link inválido.')});
 const parsed=schema.safeParse({situation:fd.get('situation'),findings:fd.get('findings'),recommendations:fd.get('recommendations'),profileUrl:fd.get('profileUrl')??''});
 if(!parsed.success)return {ok:false,message:'Preencha a situação, análise e recomendações. Confira o link do perfil.'};
 const {data:lead,error:le}=await supabase.from('leads').select('id,name,company,segment,cidade_uf,form_origin,service_interest').eq('id',id).maybeSingle();
 if(le||!lead)return {ok:false,message:'Lead não encontrado.'};
 const {data:existing,error:pe}=await supabase.from('prospects').select('id,analysis,status').eq('lead_id',id).eq('recommended_service','google_meu_negocio').order('created_at',{ascending:false}).limit(1).maybeSingle();
 if(pe)return {ok:false,message:'Não foi possível consultar diagnósticos vinculados.'};
 if(existing&&['descartado','convertido'].includes(existing.status))return {ok:false,message:'Diagnóstico encerrado. Revise a ficha antes de alterar.'};
 const v=parsed.data;
 const analysis={...(existing?.analysis??{}),observations:[v.situation,v.findings,v.recommendations],reasons:[v.situation],gmn_draft:v,diagnostic_origin:'Informações registradas pela equipe; métricas não informadas não foram verificadas.',analyzed_with:'manual-inbound'};
 const patch={analysis,analyzed_at:new Date().toISOString(),recommended_service:'google_meu_negocio'};
 const result=existing?await supabase.from('prospects').update(patch).eq('id',existing.id).eq('lead_id',id).select('id').single():await supabase.from('prospects').insert({...patch,name:lead.company&&lead.company.toLowerCase()!=='autônomo'?lead.company:lead.name,category:lead.segment,address:lead.cidade_uf,lead_id:id,source:'inbound',status:'analisado',created_by:profile.id}).select('id').single();
 if(result.error||!result.data)return {ok:false,message:'Não foi possível salvar o diagnóstico.'};
 if(v.profileUrl){const {error}=await supabase.from('leads').update({gmn_profile_url:v.profileUrl}).eq('id',id);if(error)return {ok:false,message:'Diagnóstico salvo, mas o link do perfil não foi atualizado.'};}
 revalidatePath('/crm');revalidatePath('/crm/'+id);revalidatePath('/prospeccao');
 return {ok:true,message:'Diagnóstico salvo. Visualize e copie o link para enviar.'};
}


/** Generates a linked website report only on explicit staff request; no outreach is sent. */
export async function generateSiteDiagnostic(id:string,fd:FormData):Promise<InlineLeadActionResult>{
 const {supabase,profile}=await requireModule('crm');
 if(!z.string().uuid().safeParse(id).success||!['admin','comercial'].includes(profile.role))return {ok:false,message:'Sem permissão para criar diagnóstico.'};
 const mode=fd.get('siteMode');const raw=String(fd.get('website')??'').trim();
 if(mode!=='existing'&&mode!=='missing')return {ok:false,message:'Confirme se a empresa possui site.'};
 let website:string|null=null;
 if(mode==='existing'){try{const u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);if(!/^https?:$/.test(u.protocol)||!u.hostname.includes('.')||u.username||u.password)throw new Error();website=u.origin+u.pathname;}catch{return {ok:false,message:'Informe o endereço válido do site atual.'};}}
 const {data:lead,error:le}=await supabase.from('leads').select('id,name,company,segment,service_interest').eq('id',id).maybeSingle();
 if(le||!lead)return {ok:false,message:'Lead não encontrado.'};
 if(!/site|landing page/i.test(lead.service_interest??''))return {ok:false,message:'Este lead não solicitou um serviço de sites.'};
 const {data:existing,error:pe}=await supabase.from('prospects').select('id,status,analysis').eq('lead_id',id).eq('recommended_service','site_institucional').order('created_at',{ascending:false}).limit(1).maybeSingle();
 if(pe)return {ok:false,message:'Não foi possível consultar os diagnósticos.'};
 if(existing&&['descartado','convertido'].includes(existing.status))return {ok:false,message:'Diagnóstico encerrado.'};
 let analysis:Record<string,unknown>;let score:number|null=null;
 if(website){
  try{
   const {analyzeSite}=await import('@/integrations/site-analyzer');
   const {scoreProspect}=await import('@/lib/prospecting/analysis');
   const site=await analyzeSite(website,{withPageSpeed:true});
   const scored=scoreProspect({hasWebsite:true,site,rating:null,reviews:null,contact:{}});
   score=scored.score;
   analysis={site,observations:scored.observations,reasons:scored.reasons,need_score:scored.need,analyzed_with:'manual-inbound-site'};
  }catch{return {ok:false,message:'Não foi possível analisar este endereço. Confira o site e tente novamente.'};}
 }else{
  analysis={site:null,observations:['Ausência de site confirmada pela equipe.'],analyzed_with:'manual-inbound-no-site'};
 }
 const patch={website,analysis,score,analyzed_at:new Date().toISOString(),recommended_service:'site_institucional',analysis_error:null};
 const result=existing?await supabase.from('prospects').update(patch).eq('id',existing.id).eq('lead_id',id).select('id').single():await supabase.from('prospects').insert({...patch,name:lead.company||lead.name,category:lead.segment,lead_id:id,source:'inbound',status:'analisado',created_by:profile.id}).select('id').single();
 if(result.error||!result.data)return {ok:false,message:'Não foi possível salvar o diagnóstico.'};
 await supabase.from('lead_interactions').insert({lead_id:id,kind:'sistema',content:website?'Diagnóstico técnico de site gerado para revisão.':'Página de oportunidade de criação de site gerada para revisão.'});
 revalidatePath('/crm');revalidatePath('/crm/'+id);revalidatePath('/prospeccao');
 return {ok:true,message:'Diagnóstico gerado. Revise e copie o link para enviar.'};
}
