'use server';

import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {requireModule} from '@/lib/session';
import {EDITORIAL_PLAN_IDS} from '@/lib/editorial';

const uuid=z.string().uuid();
const STAFF_ROLES=['admin','comercial','designer','trafego'];

type Result={ok:boolean;message:string};

/**
 * Altera apenas o responsável editorial, sem mover etapas, criar tarefas ou publicar.
 * A atribuição editorial é distinta do responsável pela produção na tabela tasks.
 */
export async function assignEditorialOwner(
  activityId:string,
  previousOwnerId:string|null,
  nextOwnerId:string|null
):Promise<Result>{
  const {supabase,profile}=await requireModule('marketing');
  if(profile.role!=='admin'||!profile.active)
    return {ok:false,message:'Somente a administração pode atribuir conteúdos.'};
  if(!uuid.safeParse(activityId).success
    ||(previousOwnerId!==null&&!uuid.safeParse(previousOwnerId).success)
    ||(nextOwnerId!==null&&!uuid.safeParse(nextOwnerId).success))
    return {ok:false,message:'Identificador de conteúdo ou integrante inválido.'};
  if(previousOwnerId===nextOwnerId)return {ok:true,message:'Responsável mantido.'};

  if(nextOwnerId){
    const {data:person,error:personError}=await supabase.from('profiles')
      .select('id').eq('id',nextOwnerId).eq('active',true)
      .is('client_id',null).in('role',STAFF_ROLES).maybeSingle();
    if(personError||!person)
      return {ok:false,message:'Selecione um integrante ativo da equipe MUVENS.'};
  }

  let change=supabase.from('marketing_activities')
    .update({editorial_owner_id:nextOwnerId})
    .eq('id',activityId)
    .eq('plan_id',EDITORIAL_PLAN_IDS.muvens)
    .eq('kind','conteudo');
  change=previousOwnerId===null
    ?change.is('editorial_owner_id',null)
    :change.eq('editorial_owner_id',previousOwnerId);
  const {data,error}=await change.select('id').maybeSingle();
  if(error)return {ok:false,message:'Não foi possível atribuir. Verifique as permissões ou a configuração do módulo editorial.'};
  if(!data)return {ok:false,message:'A atribuição mudou em outra sessão. Atualize o conteúdo.'};
  revalidatePath('/marketing');
  return {ok:true,message:nextOwnerId?'Responsável editorial atualizado.':'Conteúdo ficou sem responsável.'};
}
