'use server';

import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {requireModule} from '@/lib/session';

export type TagActionResult={ok:boolean;message:string};

export const TASK_TAG_COLORS=['#B6A2F6','#C8E62B','#4AA3FF','#FFBE5C','#FF6E91','#8ED8BB','#D7D7D7'] as const;
const uid=z.string().uuid();
const nameRule=z.string().trim().min(2,'Use pelo menos 2 caracteres.').max(32,'Limite de 32 caracteres.');
const colorRule=z.enum(TASK_TAG_COLORS);
function refresh(taskId:string){
  revalidatePath('/projetos');
  revalidatePath('/projetos/tarefas/'+taskId);
}
export async function createTaskTag(taskId:string,fd:FormData):Promise<TagActionResult>{
  const {supabase,profile}=await requireModule('projetos');
  if(!uid.safeParse(taskId).success)return {ok:false,message:'Tarefa inválida.'};
  const parsed=z.object({name:nameRule,color:colorRule}).safeParse({
    name:fd.get('name'),color:fd.get('color')??'#B6A2F6'
  });
  if(!parsed.success)return {ok:false,message:parsed.error.issues[0].message};
  const {data:task,error:taskError}=await supabase.from('tasks').select('id').eq('id',taskId).maybeSingle();
  if(taskError||!task)return {ok:false,message:'Tarefa não encontrada.'};

  let {data:tag,error}=await supabase.from('workspace_tags')
    .insert({module:'tarefas',name:parsed.data.name,color:parsed.data.color,created_by:profile.id})
    .select('id').single();
  if(error?.code==='23505'){
    const found=await supabase.from('workspace_tags').select('id').eq('module','tarefas')
      .ilike('name',parsed.data.name).maybeSingle();
    if(found.error||!found.data)return {ok:false,message:'Já existe uma tag com esse nome.'};
    tag=found.data;error=null;
  }
  if(error||!tag)return {ok:false,message:'Não foi possível criar a tag.'};
  const linked=await supabase.from('task_tag_assignments')
    .upsert({task_id:taskId,tag_id:tag.id,created_by:profile.id},{onConflict:'task_id,tag_id'});
  if(linked.error)return {ok:false,message:'Tag criada, mas não foi possível aplicá-la à tarefa.'};
  refresh(taskId);
  return {ok:true,message:'Tag criada e atribuída à tarefa.'};
}
export async function toggleTaskTag(taskId:string,tagId:string,enabled:boolean):Promise<TagActionResult>{
  const {supabase,profile}=await requireModule('projetos');
  if(!uid.safeParse(taskId).success||!uid.safeParse(tagId).success)
    return {ok:false,message:'Identificador inválido.'};
  const [{data:task,error:te},{data:tag,error:ge}]=await Promise.all([
    supabase.from('tasks').select('id').eq('id',taskId).maybeSingle(),
    supabase.from('workspace_tags').select('id').eq('id',tagId).eq('module','tarefas').maybeSingle()
  ]);
  if(te||ge||!task||!tag)return {ok:false,message:'Tarefa ou tag indisponível.'};
  const {error}=enabled
    ?await supabase.from('task_tag_assignments').upsert(
      {task_id:taskId,tag_id:tagId,created_by:profile.id},{onConflict:'task_id,tag_id'})
    :await supabase.from('task_tag_assignments').delete().eq('task_id',taskId).eq('tag_id',tagId);
  if(error)return {ok:false,message:'Não foi possível atualizar as tags.'};
  refresh(taskId);
  return {ok:true,message:enabled?'Tag adicionada.':'Tag removida desta tarefa.'};
}
