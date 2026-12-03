import {TaskDetailContent} from '../../TaskDetailContent';

/** URL direta usa página completa; em ficha contextual exibe layout compacto e ações inline. */
export default async function TarefaPage({
  params,searchParams
}:{
  params:Promise<{id:string}>;
  searchParams:Promise<{taskOverlay?:string}>;
}){
  const query=await searchParams;
  return <TaskDetailContent params={params} embedded={query.taskOverlay==='1'}/>;
}
