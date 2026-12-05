'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { flash, requireModule } from '@/lib/session';
import { parseDuration } from '@/lib/domain';
import { resolveAssignees } from '@/lib/projects/assignees';
import { columnMove } from '@/lib/projects/production-board';
import {parseMonthlyPlan,monthlyTitle} from '@/lib/projects/monthly-plan';
import {isMuvensTask} from '@/lib/projects/production-links';

const optId = z.preprocess((v) => v || null, z.string().uuid().nullable());
const optDate = z.preprocess((v) => v || null, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida').nullable());
const optText = z.preprocess((v) => (typeof v === 'string' && v.trim() ? v.trim() : null), z.string().max(5000).nullable());
const dbErr = (back: string, e: { code?: string; message: string }): never =>
  flash(back, 'err', e.code === '42501' ? 'Seu perfil não tem permissão para esta ação.' : e.code === '23514' ? e.message : e.code === 'PGRST204' || e.code === '42703' || e.code === '42P01' ? 'O banco ainda não tem a atualização do quadro. Rode Q_quadro_do_cliente.sql e R_prazos_e_metricas.sql no Supabase (SQL Editor).' : 'Não foi possível concluir a operação.');

const projectSchema = z.object({
  client_id: z.string().uuid('Escolha o cliente'), name: z.string().trim().min(2, 'Informe o nome do projeto'),
  status: z.enum(['planejamento', 'em_andamento', 'pausado', 'concluido', 'cancelado']).default('planejamento'),
  starts_on: optDate, due_on: optDate, owner_id: optId, notes: optText, client_visible: z.preprocess((v) => v === 'on', z.boolean()),
});

export async function createProject(fd: FormData) {
  const { supabase, profile } = await requireModule('projetos');
  const r = projectSchema.safeParse(Object.fromEntries(fd));
  if (!r.success) flash('/projetos/novo', 'err', r.error.issues[0].message);
  let owner = r.data.owner_id;
  if (!owner) owner = (await supabase.from('clients').select('owner_id').eq('id', r.data.client_id).maybeSingle()).data?.owner_id ?? null;   // sem responsável escolhido: o da conta do cliente
  const { data, error } = await supabase.from('projects').insert({ ...r.data, owner_id: owner, created_by: profile.id }).select('id').single();
  if (error) dbErr('/projetos/novo', error);
  revalidatePath('/projetos');
  flash(`/projetos/${data!.id}`, 'ok', 'Projeto criado.');
}

export async function updateProject(id: string, fd: FormData) {
  const { supabase } = await requireModule('projetos');
  const r = projectSchema.omit({ client_id: true }).safeParse(Object.fromEntries(fd));
  if (!r.success) flash(`/projetos/${id}`, 'err', r.error.issues[0].message);
  const { error } = await supabase.from('projects').update(r.data).eq('id', id);
  if (error) dbErr(`/projetos/${id}`, error);
  revalidatePath(`/projetos/${id}`);
  flash(`/projetos/${id}`, 'ok', 'Projeto atualizado.');
}

const taskSchema = z.object({
  title: z.string().trim().min(2, 'Informe o título da tarefa'), briefing: optText, assignee_id: optId, due_on: optDate, starts_on: optDate, review_due_on: optDate, changes_due_on: optDate,
  service_id: optId,
  area: z.preprocess((v) => v || null, z.enum(['diagramacao', 'social_media', 'outro']).nullable()),
  priority: z.enum(['baixa', 'media', 'alta', 'urgente']).default('media'),
});

export async function createTask(fd: FormData) {
  const { supabase, profile } = await requireModule('projetos');
  const projectId = String(fd.get('project_id') ?? '');
  const back = `/projetos/tarefas/nova?project=${projectId}`;
  if (!/^[0-9a-f-]{36}$/.test(projectId)) flash('/projetos/tarefas/nova', 'err', 'Escolha o projeto.');
  const monthly=fd.get('monthly')==='1';
  const monthlyPlan=monthly?parseMonthlyPlan(fd):null;
  if(monthly&&!monthlyPlan)flash(back+'&mode=monthly','err','Revise o mês, estratégia, objetivos e quantidades.');
  const fields=Object.fromEntries(fd);
  if(monthlyPlan){fields.title=monthlyTitle(monthlyPlan.period);fields.area='social_media';}
  const r = taskSchema.safeParse(fields);
  if (!r.success) flash(back, 'err', r.error.issues[0].message);
  const plan = monthlyPlan?null:String(fd.get('deliverable_plan_id') ?? '') || null;
  const who = resolveAssignees(fd);
  const {data:project}=await supabase.from('projects').select('client_id').eq('id',projectId).maybeSingle();
  if(!project)flash(back,'err','Projeto não encontrado.');
  const { data, error } = await supabase.from('tasks').insert({ ...r.data, assignee_id: who.principal, project_id: projectId, deliverable_plan_id: plan, created_by: profile.id, ...(monthlyPlan?{monthly_plan:monthlyPlan,internal:isMuvensTask(project.client_id)}:{}) }).select('id, out_of_scope').single();
  if(error&&monthlyPlan&&error.code==='23505')flash(back+'&mode=monthly','err','Já existe um planejamento mensal para este cliente e mês.');
  if (error) dbErr(back, error);
  if (who.others.length) await supabase.from('task_assignees').insert(who.others.map((user_id) => ({ task_id: data!.id, user_id, added_by: profile.id })));
  revalidatePath('/projetos');
  flash(`/projetos/tarefas/${data!.id}`, data!.out_of_scope ? 'err' : 'ok', data!.out_of_scope ? 'Tarefa criada, mas EXCEDE a quantidade contratada: marcada como fora do escopo (orçar à parte).' : 'Tarefa criada.');
}

export type InlineTaskResult={ok:boolean;message:string};
const success=(message:string):InlineTaskResult=>({ok:true,message});
const failure=(message:string):InlineTaskResult=>({ok:false,message});

async function persistMonthlyPlan(id:string,fd:FormData):Promise<InlineTaskResult>{
  const {supabase,profile}=await requireModule('projetos');
  if(!['admin','comercial','designer','trafego'].includes(profile.role))return failure('Sem permissão.');
  const plan=parseMonthlyPlan(fd);
  if(!plan)return failure('Revise estratégia, objetivos e quantidades.');
  const {data:task,error:readError}=await supabase.from('tasks').select('monthly_plan').eq('id',id).maybeSingle();
  if(readError||!task?.monthly_plan||task.monthly_plan.period!==plan.period)return failure('Planejamento mensal não encontrado.');
  const {data,error}=await supabase.from('tasks').update({monthly_plan:plan}).eq('id',id).select('id').maybeSingle();
  if(error||!data)return failure('Não foi possível salvar o planejamento.');
  revalidatePath('/projetos');revalidatePath('/projetos/tarefas/'+id);
  return success('Planejamento atualizado.');
}
export async function saveMonthlyPlan(id:string,fd:FormData){const r=await persistMonthlyPlan(id,fd);flash('/projetos/tarefas/'+id,r.ok?'ok':'err',r.message);}
export async function saveMonthlyPlanInline(id:string,fd:FormData){return persistMonthlyPlan(id,fd);}

/** Validação e persistência compartilhadas pela página tradicional e pelo modal. */
async function persistTaskEdit(id:string,fd:FormData):Promise<InlineTaskResult>{
  const {supabase,profile}=await requireModule('projetos');
  const r=taskSchema.safeParse(Object.fromEntries(fd));
  if(!r.success)return failure(r.error.issues[0].message);
  const who=resolveAssignees(fd);
  const {error}=await supabase.from('tasks').update({
    ...r.data,
    assignee_id:who.principal,
    internal:fd.get('internal')==='on',
    briefing_public:String(fd.get('briefing_public')??'').trim()||null,
    out_of_scope:fd.get('out_of_scope')==='on',
    out_of_scope_note:String(fd.get('out_of_scope_note')??'').trim()||null
  }).eq('id',id);
  if(error)return failure(error.code==='42501'?'Sem permissão para editar.':'Não foi possível atualizar a tarefa.');
  const assigneeError=await syncOtherAssignees(supabase,id,who.others,profile.id);
  if(assigneeError)return failure('A tarefa foi editada, mas não foi possível sincronizar os colaboradores. Atualize e confira as atribuições.');
  revalidatePath('/projetos');
  revalidatePath('/projetos/tarefas/'+id);
  return success('Tarefa atualizada.');
}
export async function updateTask(id:string,fd:FormData){
  const result=await persistTaskEdit(id,fd);
  flash('/projetos/tarefas/'+id,result.ok?'ok':'err',result.message);
}
export async function updateTaskInline(id:string,fd:FormData):Promise<InlineTaskResult>{
  return persistTaskEdit(id,fd);
}

/** Edição rápida de atribuições sem modificar título ou briefing. */
async function persistTaskTeam(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  const {supabase,profile}=await requireModule('projetos');
  if(!z.string().uuid().safeParse(taskId).success)return failure('Tarefa inválida.');
  const team=resolveAssignees(fd);
  const participants=[...new Set([...(team.principal?[team.principal]:[]),...team.others])];
  const {data:task,error:taskError}=await supabase.from('tasks').select('id').eq('id',taskId).maybeSingle();
  if(taskError||!task)return failure('Tarefa indisponível.');
  if(participants.length){
    const {data:profiles,error:peopleError}=await supabase.from('profiles')
      .select('id').in('id',participants).eq('active',true)
      .in('role',['admin','comercial','designer','trafego']);
    if(peopleError||profiles?.length!==participants.length)
      return failure('Escolha apenas pessoas ativas da equipe Muvens.');
  }
  const {error}=await supabase.from('tasks').update({assignee_id:team.principal}).eq('id',taskId);
  if(error)return failure(error.code==='42501'?'Sem permissão para atribuir pessoas.':'Não foi possível alterar o responsável.');
  const syncError=await syncOtherAssignees(supabase,taskId,team.others,profile.id);
  if(syncError)return failure('O responsável principal foi atualizado, mas houve erro ao sincronizar colaboradores. Atualize e confira as atribuições.');
  revalidatePath('/projetos');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success('Responsáveis atualizados.');
}
export async function saveTaskTeam(taskId:string,fd:FormData){
  const result=await persistTaskTeam(taskId,fd);
  flash('/projetos/tarefas/'+taskId,result.ok?'ok':'err',result.message);
}
export async function saveTaskTeamInline(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  return persistTaskTeam(taskId,fd);
}

/** Prazo e prioridade editáveis diretamente na sidebar da tarefa. */
async function persistTaskPlanning(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  const {supabase}=await requireModule('projetos');
  if(!z.string().uuid().safeParse(taskId).success)return failure('Tarefa inválida.');
  const parsed=z.object({
    priority:z.enum(['baixa','media','alta','urgente']),
    due_on:optDate
  }).safeParse(Object.fromEntries(fd));
  if(!parsed.success)return failure(parsed.error.issues[0].message);
  const {error}=await supabase.from('tasks').update(parsed.data).eq('id',taskId);
  if(error)return failure(error.code==='42501'?'Sem permissão para alterar a tarefa.':'Não foi possível salvar prazo e prioridade.');
  revalidatePath('/projetos');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success('Prazo e prioridade atualizados.');
}
export async function saveTaskPlanning(taskId:string,fd:FormData){
  const result=await persistTaskPlanning(taskId,fd);
  flash('/projetos/tarefas/'+taskId,result.ok?'ok':'err',result.message);
}
export async function saveTaskPlanningInline(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  return persistTaskPlanning(taskId,fd);
}

/** Alteração explícita da visibilidade no Portal do Cliente, restrita à administração/comercial. */
async function persistTaskVisibility(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  const {supabase,profile}=await requireModule('projetos');
  if(!['admin','comercial'].includes(profile.role))
    return failure('Somente administração ou comercial pode alterar a visibilidade no portal.');
  if(!z.string().uuid().safeParse(taskId).success)return failure('Tarefa inválida.');
  const requested=String(fd.get('visibility')??'');
  if(!['interno','portal'].includes(requested))return failure('Opção de visibilidade inválida.');
  const {data,error}=await supabase.from('tasks')
    .update({internal:requested==='interno'}).eq('id',taskId)
    .select('id').maybeSingle();
  if(error||!data)return failure('Não foi possível alterar a visibilidade.');
  revalidatePath('/projetos');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success(requested==='portal'
    ?'Tarefa liberada para o portal, conforme as configurações do projeto.'
    :'Tarefa restrita à equipe.');
}
export async function saveTaskVisibility(taskId:string,fd:FormData){
  const result=await persistTaskVisibility(taskId,fd);
  flash('/projetos/tarefas/'+taskId,result.ok?'ok':'err',result.message);
}
export async function saveTaskVisibilityInline(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  return persistTaskVisibility(taskId,fd);
}

/** Kanban: devolve mensagem de erro (ou null). As regras do fluxo de aprovação vêm do banco. */
export async function moveTask(id: string, column: string): Promise<string | null> {
  const { supabase,profile } = await requireModule('projetos');
  if(!['admin','comercial','designer','trafego'].includes(profile.role))return 'Sem permissão para mover tarefas.';
  if(!z.string().uuid().safeParse(id).success)return 'Tarefa inválida.';
  const {data:task,error:readError}=await supabase.from('tasks').select('status,origin,area,category,production_stage').eq('id',id).maybeSingle();
  if(readError||!task)return 'Não foi possível carregar a etapa atual.';
  const target=columnMove({...task,productionStage:task.production_stage},column);
  if(!target)return 'Movimentação inválida. Respeite as etapas de revisão e aprovação.';
  let update=supabase.from('tasks').update(target).eq('id',id).eq('status',task.status);
  update=task.production_stage===null?update.is('production_stage',null):update.eq('production_stage',task.production_stage);
  const {data,error}=await update.select('id').maybeSingle();
  if(error)return error.code==='23514'||error.code==='42501'?error.message:'Não foi possível mover a tarefa.';
  if(!data)return 'A tarefa foi alterada por outra pessoa. Atualize o quadro.';
  revalidatePath('/projetos');
  revalidatePath('/projetos/tarefas/'+id);
  return null;
}

export async function recordTaskActivity(taskId:string,kind:'aberta'|'cronometro_iniciado'|'cronometro_pausado'):Promise<InlineTaskResult>{
  const {supabase,profile}=await requireModule('projetos');
  if(!z.string().uuid().safeParse(taskId).success||!['aberta','cronometro_iniciado','cronometro_pausado'].includes(kind))return failure('Atividade inválida.');
  if(kind!=='aberta'&&!['admin','comercial','designer','trafego'].includes(profile.role))return failure('Sem permissão.');
  const {error}=await supabase.from('task_events').insert({task_id:taskId,actor_id:profile.id,kind});
  if(error)return failure('Não foi possível registrar a atividade.');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success('Atividade registrada.');
}

async function persistTaskStatus(id:string,status:string,fd:FormData):Promise<InlineTaskResult>{
  const {supabase,profile}=await requireModule('projetos');
  const note=String(fd.get('note')??'').trim();
  const {error}=await supabase.from('tasks').update({status}).eq('id',id);
  if(error)return failure(error.code==='42501'?'Sem permissão para alterar a etapa.':'Não foi possível atualizar a etapa.');
  if(note)await supabase.from('task_comments').insert({task_id:id,author_id:profile.id,body:note});
  revalidatePath('/projetos');
  revalidatePath('/projetos/tarefas/'+id);
  return success('Status atualizado.');
}
export async function setTaskStatus(id:string,status:string,fd:FormData){
  const result=await persistTaskStatus(id,status,fd);
  flash('/projetos/tarefas/'+id,result.ok?'ok':'err',result.message);
}
export async function setTaskStatusInline(id:string,status:string,fd:FormData):Promise<InlineTaskResult>{
  return persistTaskStatus(id,status,fd);
}

async function persistChecklistAdd(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  const {supabase}=await requireModule('projetos');
  const text=String(fd.get('text')??'').trim();
  if(!text)return failure('Escreva o item.');
  const {error}=await supabase.from('task_checklist_items')
    .insert({task_id:taskId,text,position:Date.now()%1_000_000_000});
  if(error)return failure('Não foi possível adicionar o item.');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success('Item adicionado.');
}
export async function addChecklistItem(taskId:string,fd:FormData){
  const result=await persistChecklistAdd(taskId,fd);
  flash('/projetos/tarefas/'+taskId,result.ok?'ok':'err',result.message);
}
export async function addChecklistItemInline(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  return persistChecklistAdd(taskId,fd);
}

async function persistChecklistToggle(taskId:string,itemId:string,done:boolean):Promise<InlineTaskResult>{
  const {supabase}=await requireModule('projetos');
  const {data,error}=await supabase.from('task_checklist_items').update({done})
    .eq('id',itemId).eq('task_id',taskId).select('id').maybeSingle();
  if(error||!data)return failure('Não foi possível atualizar este item do checklist.');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success(done?'Etapa concluída.':'Etapa reaberta.');
}
export async function toggleChecklistItem(taskId:string,itemId:string,done:boolean){
  await persistChecklistToggle(taskId,itemId,done);
}
export async function toggleChecklistItemInline(taskId:string,itemId:string,done:boolean,_fd:FormData):Promise<InlineTaskResult>{
  return persistChecklistToggle(taskId,itemId,done);
}
async function persistChecklistRemove(taskId:string,itemId:string):Promise<InlineTaskResult>{
  const {supabase}=await requireModule('projetos');
  const {data,error}=await supabase.from('task_checklist_items').delete()
    .eq('id',itemId).eq('task_id',taskId).select('id').maybeSingle();
  if(error||!data)return failure('Não foi possível remover este item do checklist.');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success('Etapa removida.');
}
export async function removeChecklistItem(taskId:string,itemId:string){
  await persistChecklistRemove(taskId,itemId);
}
export async function removeChecklistItemInline(taskId:string,itemId:string,_fd:FormData):Promise<InlineTaskResult>{
  return persistChecklistRemove(taskId,itemId);
}

async function persistTaskComment(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  const {supabase,profile}=await requireModule('projetos');
  const body=String(fd.get('body')??'').trim();
  if(!body)return failure('Escreva o comentário.');
  const visible=fd.get('client_visible')==='on';
  const {error}=await supabase.from('task_comments').insert({
    task_id:taskId,author_id:profile.id,body,client_visible:visible
  });
  if(error)return failure('Não foi possível registrar o comentário.');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success(visible?'Mensagem enviada ao cliente (visível no portal).':'Comentário interno publicado.');
}
export async function addComment(taskId:string,fd:FormData){
  const result=await persistTaskComment(taskId,fd);
  flash('/projetos/tarefas/'+taskId,result.ok?'ok':'err',result.message);
}
export async function addCommentInline(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  return persistTaskComment(taskId,fd);
}

async function persistTaskTime(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  const {supabase,profile}=await requireModule('projetos');
  const minutes=parseDuration(String(fd.get('duration')??''));
  if(!minutes)return failure('Informe o tempo como 1:30 ou 1,5 (horas), até 24h.');
  const day=String(fd.get('worked_on')??'');
  const {error}=await supabase.from('time_entries').insert({
    task_id:taskId,user_id:profile.id,minutes,
    worked_on:/^\d{4}-\d{2}-\d{2}$/.test(day)?day:undefined,
    note:String(fd.get('note')??'').trim()||null
  });
  if(error)return failure('Não foi possível registrar as horas.');
  revalidatePath('/projetos');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success('Horas registradas.');
}
export async function logTime(taskId:string,fd:FormData){
  const result=await persistTaskTime(taskId,fd);
  flash('/projetos/tarefas/'+taskId,result.ok?'ok':'err',result.message);
}
export async function logTimeInline(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  return persistTaskTime(taskId,fd);
}

async function persistDeleteTime(taskId:string,entryId:string):Promise<InlineTaskResult>{
  const {supabase}=await requireModule('projetos');
  const {error}=await supabase.from('time_entries').delete().eq('id',entryId).eq('task_id',taskId);
  if(error)return failure('Não foi possível remover o lançamento.');
  revalidatePath('/projetos');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success('Lançamento removido.');
}
export async function deleteTime(taskId:string,entryId:string){
  const r=await persistDeleteTime(taskId,entryId);
  flash('/projetos/tarefas/'+taskId,r.ok?'ok':'err',r.message);
}
export async function deleteTimeInline(taskId:string,entryId:string,_fd:FormData):Promise<InlineTaskResult>{
  return persistDeleteTime(taskId,entryId);
}

/** Upload direto ao Storage (o navegador envia o arquivo; evita o limite de corpo das funções serverless). */
export async function prepareTaskUpload(taskId: string, fileName: string): Promise<{ path: string; token: string } | { error: string }> {
  const { supabase } = await requireModule('projetos');
  if (!/^[0-9a-f-]{36}$/.test(taskId)) return { error: 'Tarefa inválida.' };
  const path = `${taskId}/${Date.now()}-${fileName.replace(/[^\w.-]+/g, '_').slice(-80)}`;
  const { data, error } = await supabase.storage.from('task-files').createSignedUploadUrl(path);
  if (error || !data) return { error: 'Não foi possível iniciar o envio (sem permissão?).' };
  return { path, token: data.token };
}
export async function registerTaskFile(taskId: string, path: string, name: string, size: number): Promise<string | null> {
  const { supabase } = await requireModule('projetos');
  if (!path.startsWith(`${taskId}/`)) return 'Caminho inválido.';
  const { error } = await supabase.from('task_files').insert({ task_id: taskId, path, name: name.slice(0, 200), size });
  if (error) return 'Não foi possível registrar o arquivo.';
  revalidatePath(`/projetos/tarefas/${taskId}`);
  return null;
}
async function persistDeleteTaskFile(taskId:string,fileId:string):Promise<InlineTaskResult>{
  const {supabase}=await requireModule('projetos');
  const {data,error:lookup}=await supabase.from('task_files')
    .select('path').eq('id',fileId).eq('task_id',taskId).maybeSingle();
  if(lookup||!data)return failure('Arquivo não encontrado ou sem permissão.');
  const {error:storageError}=await supabase.storage.from('task-files').remove([data.path]);
  if(storageError)return failure('Não foi possível remover o arquivo do armazenamento.');
  const {error}=await supabase.from('task_files').delete().eq('id',fileId).eq('task_id',taskId);
  if(error)return failure('Não foi possível concluir a remoção do arquivo.');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success('Arquivo removido.');
}
export async function deleteTaskFile(taskId:string,fileId:string){
  const result=await persistDeleteTaskFile(taskId,fileId);
  flash('/projetos/tarefas/'+taskId,result.ok?'ok':'err',result.message);
}
export async function deleteTaskFileInline(taskId:string,fileId:string,_fd:FormData):Promise<InlineTaskResult>{
  return persistDeleteTaskFile(taskId,fileId);
}

export async function createPlan(fd: FormData) {
  const { supabase, profile } = await requireModule('projetos');
  const month = String(fd.get('period_month') ?? '');
  const qty = Number(fd.get('quantity'));
  const name = String(fd.get('name') ?? '').trim();
  const back = '/projetos?view=entregaveis';
  if (!/^\d{4}-\d{2}$/.test(month) || !name || !(qty > 0)) flash(back, 'err', 'Informe cliente, nome, mês e quantidade.');
  const { error } = await supabase.from('deliverable_plans').insert({ client_id: String(fd.get('client_id')), project_id: String(fd.get('project_id') ?? '') || null, name, period_month: `${month}-01`, quantity: Math.floor(qty), created_by: profile.id });
  if (error) flash(back, 'err', error.code === '23505' ? 'Já existe esse entregável para o cliente neste mês.' : error.code === '42501' ? 'Apenas administrador ou comercial define entregáveis contratados.' : 'Não foi possível salvar.');
  revalidatePath('/projetos');
  flash(back, 'ok', 'Entregável contratado criado.');
}

export async function saveRate(fd: FormData) {
  const { supabase } = await requireModule('projetos');
  const v = Number(String(fd.get('hourly_cost') ?? '').replace(/\./g, '').replace(',', '.'));
  if (!(v >= 0)) flash('/projetos?view=rentabilidade', 'err', 'Custo/hora inválido.');
  const { error } = await supabase.from('staff_rates').upsert({ user_id: String(fd.get('user_id')), hourly_cost: v, updated_at: new Date().toISOString() });
  if (error) flash('/projetos?view=rentabilidade', 'err', 'Apenas administrador ou financeiro define custo/hora.');
  revalidatePath('/projetos');
  flash('/projetos?view=rentabilidade', 'ok', 'Custo/hora salvo.');
}

async function persistFileVisibility(taskId:string,fileId:string,visible:boolean):Promise<InlineTaskResult>{
  const {supabase}=await requireModule('projetos');
  const {error}=await supabase.from('task_files')
    .update({client_visible:visible}).eq('id',fileId).eq('task_id',taskId);
  if(error)return failure('Não foi possível alterar a visibilidade.');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success(visible?'Arquivo visível ao cliente (aparece na aprovação e, depois de aprovado, nos documentos).':'Arquivo oculto do cliente.');
}
export async function toggleFileVisible(taskId:string,fileId:string,visible:boolean){
  const result=await persistFileVisibility(taskId,fileId,visible);
  flash('/projetos/tarefas/'+taskId,result.ok?'ok':'err',result.message);
}
export async function toggleFileVisibleInline(taskId:string,fileId:string,visible:boolean,_fd:FormData):Promise<InlineTaskResult>{
  return persistFileVisibility(taskId,fileId,visible);
}

async function persistTaskLink(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  const {supabase,profile}=await requireModule('projetos');
  const url=String(fd.get('url')??'').trim();
  if(!/^https?:\/\//i.test(url)||url.length>1000)
    return failure('O link precisa começar com http:// ou https://');
  const kind=['conteudo','referencia','entrega'].includes(String(fd.get('kind')))
    ?String(fd.get('kind')):'entrega';
  const {error}=await supabase.from('task_links').insert({
    task_id:taskId,kind,label:String(fd.get('label')??'').trim().slice(0,120)||null,
    url,client_visible:fd.get('client_visible')==='on',added_by:profile.id
  });
  if(error)return failure('Não foi possível adicionar o link.');
  revalidatePath('/projetos');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success('Link adicionado.');
}
export async function addTaskLink(taskId:string,fd:FormData){
  const result=await persistTaskLink(taskId,fd);
  flash('/projetos/tarefas/'+taskId,result.ok?'ok':'err',result.message);
}
export async function addTaskLinkInline(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  return persistTaskLink(taskId,fd);
}

async function persistRemoveTaskLink(taskId:string,linkId:string):Promise<InlineTaskResult>{
  const {supabase}=await requireModule('projetos');
  const {error}=await supabase.from('task_links').delete().eq('id',linkId).eq('task_id',taskId);
  if(error)return failure('Não foi possível remover o link.');
  revalidatePath('/projetos');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success('Link removido.');
}
export async function removeTaskLink(taskId:string,linkId:string){
  const result=await persistRemoveTaskLink(taskId,linkId);
  flash('/projetos/tarefas/'+taskId,result.ok?'ok':'err',result.message);
}
export async function removeTaskLinkInline(taskId:string,linkId:string,_fd:FormData):Promise<InlineTaskResult>{
  return persistRemoveTaskLink(taskId,linkId);
}

export async function saveBoardSettings(fd: FormData) {
  const { supabase, profile } = await requireModule('projetos');
  const back = '/projetos?view=avisos';
  if (profile.role !== 'admin') flash(back, 'err', 'Somente administradores alteram estas configurações.');
  const n = (k: string, d: number) => Math.min(30, Math.max(1, Math.round(Number(fd.get(k))) || d));
  const { error } = await supabase.from('board_settings').update({ review_days: n('review_days', 3), changes_days: n('changes_days', 2), late_email_team: fd.get('late_email_team') === 'on', late_email_client: fd.get('late_email_client') === 'on' }).eq('id', 1);
  if (error) dbErr(back, error);
  revalidatePath('/projetos');
  flash(back, 'ok', 'Configurações salvas.');
}

/** Deixa task_assignees exatamente com as pessoas indicadas (inclui as novas, que são avisadas, e remove as desmarcadas). */
async function syncOtherAssignees(supabase: Awaited<ReturnType<typeof requireModule>>['supabase'],taskId:string,others:string[],by:string):Promise<string|null>{
  const {data:cur,error:readError}=await supabase.from('task_assignees').select('user_id').eq('task_id',taskId);
  if(readError)return readError.message;
  const have=new Set((cur??[]).map(c=>c.user_id as string));
  const want=new Set(others);
  const add=[...want].filter(u=>!have.has(u)),del=[...have].filter(u=>!want.has(u));
  if(add.length){
    const {error}=await supabase.from('task_assignees')
      .insert(add.map(user_id=>({task_id:taskId,user_id,added_by:by})));
    if(error)return error.message;
  }
  if(del.length){
    const {error}=await supabase.from('task_assignees')
      .delete().eq('task_id',taskId).in('user_id',del);
    if(error)return error.message;
  }
  return null;
}

async function persistTaskContacts(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  const {supabase,profile}=await requireModule('projetos');
  const want=new Set(fd.getAll('contact').map(String).filter(u=>/^[0-9a-f-]{36}$/.test(u)));
  const {data:cur,error:lookup}=await supabase.from('task_contacts').select('contact_id').eq('task_id',taskId);
  if(lookup)return failure('Não foi possível consultar os contatos atuais.');
  const have=new Set((cur??[]).map(c=>c.contact_id as string));
  const add=[...want].filter(u=>!have.has(u));
  const del=[...have].filter(u=>!want.has(u));
  if(del.length){
    const {error}=await supabase.from('task_contacts').delete().eq('task_id',taskId).in('contact_id',del);
    if(error)return failure('Não foi possível remover um contato da tarefa.');
  }
  if(add.length){
    const {error}=await supabase.from('task_contacts').insert(
      add.map(contact_id=>({task_id:taskId,contact_id,added_by:profile.id}))
    );
    if(error)return failure('Não foi possível incluir os contatos selecionados.');
  }
  revalidatePath('/projetos');
  revalidatePath('/projetos/tarefas/'+taskId);
  return success('Contatos do cliente atualizados.');
}
export async function setTaskContacts(taskId:string,fd:FormData){
  const result=await persistTaskContacts(taskId,fd);
  flash('/projetos/tarefas/'+taskId,result.ok?'ok':'err',result.message);
}
export async function setTaskContactsInline(taskId:string,fd:FormData):Promise<InlineTaskResult>{
  return persistTaskContacts(taskId,fd);
}
