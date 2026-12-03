import {notFound} from 'next/navigation';
import {DetailOverlay} from '@/components/DetailOverlay';
import {TaskDetailContent} from '../../../TaskDetailContent';
import {requireModule} from '@/lib/session';
import {taskDisplayTitle,taskCode} from '@/lib/projects/task-label';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const one=<T,>(value:T|T[]|null|undefined):T|null=>
  (Array.isArray(value)?value[0]:value)??null;

/** O modal só é interceptado a partir de navegação interna do quadro. */
export default async function InterceptedTaskDetail({
  params
}:{
  params:Promise<{id:string}>;
}){
  const {id}=await params;
  if(!UUID.test(id))notFound();
  const {supabase}=await requireModule('projetos');
  const {data:task,error}=await supabase.from('tasks')
    .select('id,title,task_number,created_at,project_id,projects(name,clients(name))')
    .eq('id',id).maybeSingle();
  if(error||!task)notFound();
  const proj=one(task.projects);
  const client=one(proj?.clients)?.name??null;
  const [{data:prev},{data:next}]=await Promise.all([
    supabase.from('tasks').select('id,title')
      .eq('project_id',task.project_id).neq('status','cancelada')
      .lt('created_at',task.created_at)
      .order('created_at',{ascending:false}).limit(1),
    supabase.from('tasks').select('id,title')
      .eq('project_id',task.project_id).neq('status','cancelada')
      .gt('created_at',task.created_at)
      .order('created_at',{ascending:true}).limit(1)
  ]);
  return <DetailOverlay
    title={taskDisplayTitle(task.task_number,client,task.title)}
    eyebrow={'Tarefas / '+(client??'Equipe')+(taskCode(task.task_number)?' / '+taskCode(task.task_number):'')}
    subtitle={[client,proj?.name].filter(Boolean).join(' · ')}
    fullHref={'/projetos/tarefas/'+id}
    previous={prev?.[0]?{href:'/projetos/tarefas/'+prev[0].id,label:prev[0].title}:null}
    next={next?.[0]?{href:'/projetos/tarefas/'+next[0].id,label:next[0].title}:null}>
    <TaskDetailContent params={Promise.resolve({id})} embedded/>
  </DetailOverlay>;
}
