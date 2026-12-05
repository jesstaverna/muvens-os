'use server';
import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {requireModule,flash} from '@/lib/session';
import {calendarMonth} from '@/lib/editorial-calendar';
import {monthlyContentHref} from '@/lib/monthly-editorial';

export async function createMonthlyTask(form:FormData){
  const {supabase,profile}=await requireModule('marketing');
  const month=String(form.get('month')??'');
  const back=monthlyContentHref({month,brand:'muvens'});
  if(profile.role!=='admin'||!profile.active)flash(back,'err','Acesso restrito à administração.');
  const project=String(form.get('project_id')??'');
  const assignee=String(form.get('assignee_id')??'');
  if(!calendarMonth(month)||!z.string().uuid().safeParse(project).success||
    (assignee&&!z.string().uuid().safeParse(assignee).success))flash(back,'err','Revise mês, projeto e responsável.');
  const {data,error}=await supabase.rpc('create_monthly_editorial_task',{p_month:month+'-01',p_project_id:project,p_assignee_id:assignee||null});
  if(error||!z.string().uuid().safeParse(data).success)flash(back,'err','Não foi possível abrir a tarefa mensal. Confira o projeto e a migração.');
  revalidatePath('/projetos');
  revalidatePath('/marketing');
  flash('/projetos/tarefas/'+data,'ok','Planejamento mensal disponível na tarefa.');
}
