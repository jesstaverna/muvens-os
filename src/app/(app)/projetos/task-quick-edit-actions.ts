'use server';

import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {requireModule} from '@/lib/session';
import {
  quickTaskCanEdit,hasQuickTaskChanges,
  quickTaskSnapshot,quickTaskChange,
  type QuickTaskSnapshot,type QuickTaskChange
} from '@/lib/projects/task-quick-edit';

type Result={ok:boolean;message:string};
const staffRoles=['admin','comercial','designer','trafego'];

/**
 * Edita exclusivamente o responsável PRINCIPAL, o prazo e a prioridade.
 * Não sincroniza task_assignees nem reescreve briefing, checklist, horas, etapas ou anexos.
 */
export async function updateTaskFromCard(
  id:string,
  original:QuickTaskSnapshot,
  next:QuickTaskChange
):Promise<Result>{
  const {supabase,profile}=await requireModule('projetos');
  if(!staffRoles.includes(profile.role)||!profile.active||profile.client_id!==null)
    return {ok:false,message:'Seu perfil não pode editar estas tarefas.'};
  if(!z.string().uuid().safeParse(id).success)
    return {ok:false,message:'Tarefa inválida.'};
  const old=quickTaskSnapshot.safeParse(original);
  const changed=quickTaskChange.safeParse(next);
  if(!old.success||!changed.success)
    return {ok:false,message:'Verifique o responsável, o prazo e a prioridade.'};
  if(!quickTaskCanEdit(old.data.status))
    return {ok:false,message:'Tarefas entregues ou canceladas não podem ser alteradas por edição rápida.'};
  if(!hasQuickTaskChanges(old.data,changed.data))
    return {ok:true,message:'Nenhuma alteração necessária.'};

  // Ao alterar apenas prazo/prioridade, preserve o responsável histórico mesmo se inativo.
  // Valide integrante ativo somente ao ATRIBUIR uma nova pessoa.
  if(changed.data.assignee_id&&changed.data.assignee_id!==old.data.assignee_id){
    const {data:person,error}=await supabase.from('profiles').select('id')
      .eq('id',changed.data.assignee_id)
      .eq('active',true).is('client_id',null).in('role',staffRoles)
      .maybeSingle();
    if(error||!person)
      return {ok:false,message:'Escolha um integrante interno e ativo da equipe.'};
  }

  // Compare-and-set: se a tarefa mudou no detalhe ou em outra aba, não sobrescrever.
  // A verificação acontece no próprio UPDATE, evitando corrida entre SELECT e UPDATE.
  let update=supabase.from('tasks')
    .update({...changed.data})
    .eq('id',id)
    .eq('status',old.data.status)
    .neq('status','entregue')
    .neq('status','cancelada')
    .eq('priority',old.data.priority);
  update=old.data.assignee_id===null
    ?update.is('assignee_id',null):update.eq('assignee_id',old.data.assignee_id);
  update=old.data.due_on===null
    ?update.is('due_on',null):update.eq('due_on',old.data.due_on);
  const {data:row,error:writeError}=await update.select('id').maybeSingle();

  if(writeError){
    return {
      ok:false,
      message:writeError.code==='42501'?'Você não tem permissão para editar esta tarefa.':
        writeError.code==='23514'?'A tarefa não atende às regras de prazo ou aprovação.':
        'Não foi possível salvar. Confira os dados e tente novamente.'
    };
  }
  if(!row)return {ok:false,message:'A tarefa foi alterada em outra sessão. Atualize o quadro antes de editar.'};

  revalidatePath('/projetos');
  revalidatePath('/projetos/tarefas/'+id);
  return {ok:true,message:'Tarefa atualizada.'};
}
