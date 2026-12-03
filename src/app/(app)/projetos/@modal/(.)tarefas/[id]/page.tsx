import {notFound} from 'next/navigation';
import {requireModule} from '@/lib/session';
import {ContextualRecordOverlay} from '@/components/ContextualRecordOverlay';
import {taskDisplayTitle,taskProjectClientName} from '@/lib/projects/task-label';
import {TaskDetailContent} from '../../../tarefas/[id]/TaskDetailContent';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function TaskInterceptedModal({
  params
}:{
  params:Promise<{id:string}>;
}){
  const {id}=await params;
  if(!uuid.test(id))notFound();

  const {supabase}=await requireModule('projetos');
  const {data:task,error}=await supabase.from('tasks')
    .select('id,title,task_number,project_id,created_at,projects(name,clients(name))')
    .eq('id',id).maybeSingle();
  if(error||!task)notFound();

  const project=Array.isArray(task.projects)?task.projects[0]:task.projects;
  const clientName=taskProjectClientName(task.projects);
  const title=taskDisplayTitle(task.task_number,clientName,task.title);
  let previous:null|{id:string}=null;
  let next:null|{id:string}=null;

  // Somente tarefas do mesmo projeto e visíveis à sessão por RLS.
  if(task.created_at&&task.project_id){
    const [prior,later]=await Promise.all([
      supabase.from('tasks').select('id').eq('project_id',task.project_id)
        .neq('status','cancelada').lt('created_at',task.created_at)
        .order('created_at',{ascending:false}).limit(1),
      supabase.from('tasks').select('id').eq('project_id',task.project_id)
        .neq('status','cancelada').gt('created_at',task.created_at)
        .order('created_at',{ascending:true}).limit(1)
    ]);
    if(!prior.error)previous=prior.data?.[0]??null;
    if(!later.error)next=later.data?.[0]??null;
  }

  return <ContextualRecordOverlay
    title={title}
    subtitle={project?.name??null}
    eyebrow="Projetos · Tarefa"
    width="comfortable"
    fullPageHref={'/projetos/tarefas/'+id}
    previous={previous?{href:'/projetos/tarefas/'+previous.id,label:'Tarefa anterior'}:null}
    next={next?{href:'/projetos/tarefas/'+next.id,label:'Próxima tarefa'}:null}>
    <TaskDetailContent params={Promise.resolve({id})} embedded/>
  </ContextualRecordOverlay>;
}
