import {TaskDetailContent} from './TaskDetailContent';

/** Endereço direto mantém a ficha de tarefa em página completa. */
export default async function TarefaPage({params}:{params:Promise<{id:string}>}){
  return <TaskDetailContent params={params}/>;
}
