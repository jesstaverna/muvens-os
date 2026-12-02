'use server';

import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {requireModule} from '@/lib/session';
import {EDITORIAL_PLAN_IDS} from '@/lib/editorial';

const MUVENS_CLIENT='7f12f038-a259-4287-b549-5e5e8c7f6ee9';
const uuid=z.string().uuid();
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
type Result={ok:boolean;message:string;taskId?:string};

async function auth(){
  const {supabase,profile}=await requireModule('marketing');
  return {supabase,admin:profile.role==='admin'&&profile.active};
}
function refresh(){
  revalidatePath('/marketing');
  revalidatePath('/projetos');
  revalidatePath('/dashboard');
}
async function linkedActivity(supabase:Awaited<ReturnType<typeof auth>>['supabase'],id:string){
  const {data,error}=await supabase.from('marketing_activities')
    .select('id,task_id')
    .eq('id',id).eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo')
    .maybeSingle();
  return error?null:data;
}
export async function attachEditorialTask(activityId:string,taskId:string):Promise<Result>{
  const {supabase,admin}=await auth();
  if(!admin)return {ok:false,message:'Apenas a administração pode vincular tarefas.'};
  if(!uuid.safeParse(activityId).success||!uuid.safeParse(taskId).success)return {ok:false,message:'Identificador inválido.'};
  const activity=await linkedActivity(supabase,activityId);
  if(!activity)return {ok:false,message:'Conteúdo indisponível.'};
  if(activity.task_id)return {ok:false,message:'Este conteúdo já possui uma tarefa vinculada.'};
  const {data:projects,error:projectError}=await supabase.from('projects')
    .select('id').eq('client_id',MUVENS_CLIENT);
  if(projectError||!projects?.length)return {ok:false,message:'Projeto interno MUVENS não encontrado.'};
  const {data:task,error:taskError}=await supabase.from('tasks')
    .select('id').eq('id',taskId).in('project_id',projects.map(p=>p.id)).maybeSingle();
  if(taskError||!task)return {ok:false,message:'Escolha uma tarefa de um projeto da MUVENS.'};
  const {data,error}=await supabase.from('marketing_activities')
    .update({task_id:taskId}).eq('id',activityId)
    .eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo')
    .is('task_id',null).select('task_id').maybeSingle();
  if(error)return {ok:false,message:error.code==='23505'?'Essa tarefa já está vinculada a outro conteúdo.':'Não foi possível vincular a tarefa.'};
  if(!data)return {ok:false,message:'O vínculo foi alterado em outra sessão. Atualize o quadro.'};
  refresh();
  return {ok:true,message:'Tarefa existente vinculada ao conteúdo.',taskId};
}
export async function createEditorialTask(activityId:string,projectId:string,dueOn:string,assigneeId:string):Promise<Result>{
  const {supabase,admin}=await auth();
  if(!admin)return {ok:false,message:'Apenas a administração pode criar tarefas.'};
  if(!uuid.safeParse(activityId).success||!uuid.safeParse(projectId).success)
    return {ok:false,message:'Conteúdo ou projeto inválido.'};
  if(dueOn&&!date.safeParse(dueOn).success)return {ok:false,message:'Prazo de produção inválido.'};
  if(assigneeId&&!uuid.safeParse(assigneeId).success)return {ok:false,message:'Responsável inválido.'};
  const {data,error}=await supabase.rpc('create_editorial_production_task',{
    p_activity_id:activityId,
    p_project_id:projectId,
    p_due_on:dueOn||null,
    p_assignee_id:assigneeId||null,
  });
  if(error)return {ok:false,message:
    error.code==='23505'?'Este conteúdo já tem uma tarefa vinculada.':
    error.code==='23514'?'Verifique o projeto ou o responsável selecionado.':
    error.code==='42501'?'Você não tem permissão para esta ação.':
    'Não foi possível criar a tarefa. Atualize e tente novamente.'};
  if(!uuid.safeParse(data).success)return {ok:false,message:'A tarefa não retornou um identificador válido.'};
  refresh();
  return {ok:true,message:'Tarefa de produção criada e vinculada.',taskId:data};
}
export async function detachEditorialTask(activityId:string,taskId:string):Promise<Result>{
  const {supabase,admin}=await auth();
  if(!admin)return {ok:false,message:'Apenas a administração pode desvincular tarefas.'};
  if(!uuid.safeParse(activityId).success||!uuid.safeParse(taskId).success)return {ok:false,message:'Identificador inválido.'};
  const {data,error}=await supabase.from('marketing_activities').update({task_id:null})
    .eq('id',activityId).eq('plan_id',EDITORIAL_PLAN_IDS.muvens)
    .eq('kind','conteudo').eq('task_id',taskId).select('id').maybeSingle();
  if(error)return {ok:false,message:'Não foi possível desvincular esta tarefa.'};
  if(!data)return {ok:false,message:'O vínculo mudou em outra sessão. Atualize o quadro.'};
  refresh();
  return {ok:true,message:'Vínculo removido. A tarefa permanece no projeto.'};
}
