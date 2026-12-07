// A ficha contextual roda em um iframe de mesma origem. Só a ficha ativa pode
// solicitar que o painel seja atualizado após uma mutação confirmada no servidor.
export const TASK_UPDATED='muvens:task-updated';

export function notifyTaskUpdated(taskId:string){
  if(typeof window!=='undefined'&&window.parent!==window){
    window.parent.postMessage({type:TASK_UPDATED,taskId},window.location.origin);
  }
}

export function isTaskUpdateMessage(
  event:Pick<MessageEvent,'origin'|'source'|'data'>,origin:string,
  frame:Window|null|undefined,taskId:string|undefined
):boolean{
  return !!frame&&!!taskId&&event.origin===origin&&event.source===frame&&
    event.data?.type===TASK_UPDATED&&event.data?.taskId===taskId;
}
