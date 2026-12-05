'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireModule, flash } from '@/lib/session';
import {shiftCalendarMonth} from '@/lib/editorial-calendar';
import { EDITORIAL_PLAN_IDS, EDITORIAL_STATES, validDay, validTime, updateBriefTime } from '@/lib/editorial';

const base = '/projetos/conteudos?brand=muvens';
const fields = z.object({
  title: z.string().trim().min(2).max(180),
  planned_on: z.string().refine(validDay),
  time: z.string().refine(v => v === '' || validTime(v)),
  format: z.string().trim().max(80),
  description: z.string().max(60000),
  cta: z.string().trim().max(500),
  destination_url: z.string().trim().max(2000).refine(v => !v || /^https?:\/\//i.test(v)),
  status: z.string().refine(v => EDITORIAL_STATES.some(s => s.value === v)),
});
export async function saveEditorial(id: string, fd: FormData) {
  const { supabase, profile } = await requireModule('marketing');
  if (profile.role !== 'admin') flash(base, 'err', 'Acesso restrito à administração.');
  if (!z.string().uuid().safeParse(id).success) flash(base, 'err', 'Conteúdo inválido.');
  const parsed = fields.safeParse(Object.fromEntries(fd));
  if (!parsed.success) flash(base, 'err', 'Revise os campos, data, horário e situação.');
  const v = parsed.data;
  const { data, error } = await supabase.from('marketing_activities')
    .update({ title: v.title, planned_on: v.planned_on, format: v.format || null, description: updateBriefTime(v.description, v.time), cta: v.cta || null, destination_url: v.destination_url || null, status: v.status })
    .eq('id', id).eq('plan_id', EDITORIAL_PLAN_IDS.muvens).eq('kind', 'conteudo').in('status', EDITORIAL_STATES.map(s => s.value)).select('id').maybeSingle();
  if (error || !data) flash(base, 'err', 'Não foi possível salvar este conteúdo.');
  revalidatePath('/marketing');
  revalidatePath('/projetos/conteudos');
  revalidatePath('/projetos');
  flash(base + '&month=' + v.planned_on.slice(0,7), 'ok', 'Conteúdo atualizado. Nenhuma publicação foi agendada.');
}

/** Edit a publication from its monthly task; do not change or schedule the task itself. */
export async function saveMonthlyEditorialInline(taskId:string,id:string,fd:FormData):Promise<{ok:boolean;message:string}>{
  const {supabase,profile}=await requireModule('marketing');
  if(profile.role!=='admin'||!profile.active)return {ok:false,message:'Acesso restrito à administração.'};
  if(!z.string().uuid().safeParse(taskId).success||!z.string().uuid().safeParse(id).success)return {ok:false,message:'Conteúdo inválido.'};
  const parsed=fields.safeParse(Object.fromEntries(fd));
  if(!parsed.success)return {ok:false,message:'Revise título, data, formato e situação.'};
  const {data:task,error:taskError}=await supabase.from('tasks').select('editorial_month')
    .eq('id',taskId).eq('editorial_plan_id',EDITORIAL_PLAN_IDS.muvens).maybeSingle();
  if(taskError||!task?.editorial_month)return {ok:false,message:'Tarefa mensal indisponível.'};
  const month=task.editorial_month.slice(0,7);
  const v=parsed.data;
  const {data,error}=await supabase.from('marketing_activities')
    .update({title:v.title,planned_on:v.planned_on,format:v.format||null,description:updateBriefTime(v.description,v.time),cta:v.cta||null,destination_url:v.destination_url||null,status:v.status})
    .eq('id',id).eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo')
    .gte('planned_on',month+'-01').lt('planned_on',shiftCalendarMonth(month,1)+'-01')
    .in('status',EDITORIAL_STATES.map(s=>s.value)).select('id').maybeSingle();
  if(error||!data)return {ok:false,message:'Não foi possível salvar. Confira se o conteúdo ainda pertence a este mês.'};
  revalidatePath('/marketing');
  revalidatePath('/projetos/conteudos');
  revalidatePath('/projetos/tarefas/'+taskId);
  return {ok:true,message:'Conteúdo atualizado. Nenhuma publicação foi agendada.'};
}
export async function saveMonthlyEditorial(taskId:string,id:string,fd:FormData){
  const result=await saveMonthlyEditorialInline(taskId,id,fd);
  flash('/projetos/tarefas/'+taskId,result.ok?'ok':'err',result.message);
}

/** Move only the editorial production status; never schedule or publish. */
export async function moveEditorial(id: string, fd: FormData) {
  const { supabase, profile } = await requireModule('marketing');
  const params = new URLSearchParams({brand:'muvens',tab:'calendar',view:'kanban'});
  const month=String(fd.get('month')??'');
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) params.set('month',month);
  const format=String(fd.get('format')??'');
  if(format.length<=80&&format)params.set('format',format);
  const filter=String(fd.get('filterStatus')??'');
  if(EDITORIAL_STATES.some(s=>s.value===filter))params.set('status',filter);
  const target='/projetos/conteudos?'+params.toString();
  if(profile.role!=='admin')flash(target,'err','Acesso restrito à administração.');
  const status=String(fd.get('status')??'');
  if(!z.string().uuid().safeParse(id).success||!EDITORIAL_STATES.some(s=>s.value===status))flash(target,'err','Etapa inválida.');
  const {data,error}=await supabase.from('marketing_activities').update({status})
    .eq('id',id).eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo')
    .in('status',EDITORIAL_STATES.map(s=>s.value)).select('id').maybeSingle();
  if(error||!data)flash(target,'err','Não foi possível mover o conteúdo.');
  revalidatePath('/marketing');
  revalidatePath('/projetos/conteudos');
  revalidatePath('/projetos');
  flash(target,'ok','Etapa atualizada. Nenhuma publicação foi agendada.');
}

/** Persist one checkbox in the existing briefing, preserving all other sections. */
export async function toggleEditorialCheck(id:string,index:number,label:string,checked:boolean):Promise<{ok:boolean;message?:string}> {
  const {supabase,profile}=await requireModule('marketing');
  if(profile.role!=='admin')return {ok:false,message:'Acesso restrito à administração.'};
  if(!z.string().uuid().safeParse(id).success||!Number.isInteger(index)||index<0||index>200||typeof label!=='string'||label.length>2000||typeof checked!=='boolean')return {ok:false,message:'Item inválido.'};
  const {data,error}=await supabase.from('marketing_activities').select('description')
    .eq('id',id).eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo').maybeSingle();
  if(error||!data||typeof data.description!=='string')return {ok:false,message:'Não foi possível localizar o checklist.'};
  const before=data.description as string;
  const lines=before.split('\n');
  const start=lines.map(line=>line.trim()).lastIndexOf('CHECKLIST');
  if(start<0)return {ok:false,message:'Checklist não encontrado.'};
  const matches=lines.map((line,i)=>({i,m:i>start?line.match(/^(\s*\[)([ xX])(\]\s+)(.*?)(\r?)$/):null})).filter(x=>x.m);
  const item=matches[index];
  if(!item?.m||item.m[4].trim()!==label)return {ok:false,message:'Checklist alterado. Atualize a página.'};
  lines[item.i]=item.m[1]+(checked?'x':' ')+item.m[3]+item.m[4]+item.m[5];
  const {data:saved,error:saveError}=await supabase.from('marketing_activities').update({description:lines.join('\n')})
    .eq('id',id).eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo').eq('description',before).select('id').maybeSingle();
  if(saveError||!saved)return {ok:false,message:'Não foi possível salvar. Atualize e tente novamente.'};
  revalidatePath('/marketing');
  revalidatePath('/projetos/conteudos');
  revalidatePath('/projetos');
  return {ok:true};
}


/**
 * Atualiza uma etapa por arrastar/soltar ou seletor acessível do Kanban.
 * Não dispara agendamento, publicação ou mudanças em mídia/briefing.
 */
export async function moveEditorialCard(id:string,from:string,to:string):
  Promise<{ok:boolean;message?:string}> {
  const {supabase,profile}=await requireModule('marketing');
  if(profile.role!=='admin')return {ok:false,message:'Somente a administração pode mover conteúdos.'};
  if(!z.string().uuid().safeParse(id).success)return {ok:false,message:'Conteúdo inválido.'};
  const valid=(s:string)=>EDITORIAL_STATES.some(stage=>stage.value===s);
  if(!valid(from)||!valid(to))return {ok:false,message:'Etapa inválida.'};
  if(from===to)return {ok:true};
  const {data,error}=await supabase.from('marketing_activities')
    .update({status:to})
    .eq('id',id)
    .eq('plan_id',EDITORIAL_PLAN_IDS.muvens)
    .eq('kind','conteudo')
    .eq('status',from)
    .select('id')
    .maybeSingle();
  if(error)return {ok:false,message:'Não foi possível salvar a mudança. Tente novamente.'};
  if(!data)return {ok:false,message:'Esse conteúdo foi alterado em outra sessão. Atualize o quadro.'};
  revalidatePath('/marketing');
  revalidatePath('/projetos/conteudos');
  revalidatePath('/projetos');
  return {ok:true};
}
