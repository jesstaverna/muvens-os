import {TaskDetailContent} from '../../TaskDetailContent';

/** Rota direta de tarefa continua como página completa. */
export default async function TarefaPage({params}:{params:Promise<{id:string}>}){
  return <TaskDetailContent params={params}/>;
}
