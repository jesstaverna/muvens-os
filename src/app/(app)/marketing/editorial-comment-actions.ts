'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireModule } from '@/lib/session';
import { EDITORIAL_PLAN_IDS } from '@/lib/editorial';

export type EditorialComment = {
  id: string;
  author_id: string;
  author_name: string;
  body: string;
  created_at: string;
};
type CommentResult = {ok:boolean;message?:string;comments?:EditorialComment[];viewer_id?:string};

export async function listEditorialComments(activityId:string):Promise<CommentResult> {
  const {supabase,profile}=await requireModule('marketing');
  if(profile.role!=='admin')return {ok:false,message:'Acesso não autorizado.'};
  if(!z.string().uuid().safeParse(activityId).success)return {ok:false,message:'Conteúdo inválido.'};
  const {data:activity,error:activityError}=await supabase.from('marketing_activities')
    .select('id').eq('id',activityId).eq('plan_id',EDITORIAL_PLAN_IDS.muvens)
    .eq('kind','conteudo').maybeSingle();
  if(activityError||!activity)return {ok:false,message:'Conteúdo não encontrado.'};
  const {data:rows,error}=await supabase.from('editorial_comments')
    .select('id,author_id,body,created_at')
    // Buscar as mais recentes, e depois exibir cronologicamente como conversa.
    .eq('activity_id',activityId).order('created_at',{ascending:false}).limit(150);
  if(error)return {ok:false,message:'Não foi possível carregar os comentários.'};
  const recent=[...(rows??[])].reverse();
  const ids=[...new Set(recent.map(row=>row.author_id))];
  const {data:authors}=ids.length?await supabase.from('profiles').select('id,full_name').in('id',ids):{data:[] as {id:string;full_name:string|null}[]};
  const byId=new Map((authors??[]).map(p=>[p.id,p.full_name||'Equipe']));
  return {ok:true,viewer_id:profile.id,comments:recent.map(row=>({
    id:row.id,author_id:row.author_id,body:row.body,created_at:row.created_at,
    author_name:byId.get(row.author_id)??'Equipe'
  }))};
}

export async function postEditorialComment(activityId:string,body:string):Promise<{ok:boolean;message?:string}> {
  const {supabase,profile}=await requireModule('marketing');
  if(profile.role!=='admin')return {ok:false,message:'Apenas a administração pode comentar.'};
  if(!z.string().uuid().safeParse(activityId).success)return {ok:false,message:'Conteúdo inválido.'};
  const parsed=z.string().trim().min(1,'Escreva uma mensagem.').max(4000).safeParse(body);
  if(!parsed.success)return {ok:false,message:'O comentário precisa ter de 1 a 4.000 caracteres.'};
  const {data:activity,error:activityError}=await supabase.from('marketing_activities')
    .select('id').eq('id',activityId).eq('plan_id',EDITORIAL_PLAN_IDS.muvens)
    .eq('kind','conteudo').maybeSingle();
  if(activityError||!activity)return {ok:false,message:'Conteúdo não encontrado.'};
  const {error}=await supabase.from('editorial_comments')
    .insert({activity_id:activityId,author_id:profile.id,body:parsed.data});
  if(error)return {ok:false,message:'Não foi possível salvar o comentário.'};
  revalidatePath('/marketing');
  return {ok:true};
}
