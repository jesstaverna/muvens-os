'use client';

import {useRouter} from 'next/navigation';
import {useCallback,useEffect,useRef,useState,type MouseEvent,type ReactNode} from 'react';
import {DetailOverlay} from '@/components/DetailOverlay';
import {isTaskUpdateMessage} from './task-overlay-sync';

type TaskCardLink={id:string;title:string};
type OpenTask={id:string;title:string;siblings:TaskCardLink[]};

export function taskNeighbors(items:readonly TaskCardLink[],id:string){
  const index=items.findIndex(item=>item.id===id);
  return {previous:index>0?items[index-1]:null,next:index>=0&&index<items.length-1?items[index+1]:null};
}
const taskPath=/^\/projetos\/tarefas\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i;

export function taskIdForOverlay(href:string,currentUrl:string):string|null{
  try{
    const url=new URL(href,currentUrl);
    if(url.origin!==new URL(currentUrl).origin)return null;
    return taskPath.exec(url.pathname)?.[1]??null;
  }catch{return null;}
}

/**
 * Sempre mantém o quadro de Projetos/Tarefas renderizado.
 * A interceptação do Next.js é mantida para URLs externas e acesso direto,
 * mas a navegação clicada no workspace não depende de uma rota interceptada.
 */
export function TaskOverlayWorkspace({children,modal}:{children:ReactNode;modal:ReactNode}){
  const router=useRouter();
  const [task,setTask]=useState<OpenTask|null>(null);
  const workspace=useRef<HTMLDivElement>(null);
  const taskFrame=useRef<HTMLIFrameElement>(null);
  const openTaskId=task?.id;
  useEffect(()=>{
    if(!openTaskId)return;
    const onMessage=(event:MessageEvent)=>{
      if(isTaskUpdateMessage(event,window.location.origin,taskFrame.current?.contentWindow,openTaskId))router.refresh();
    };
    window.addEventListener('message',onMessage);
    return ()=>window.removeEventListener('message',onMessage);
  },[openTaskId,router]);
  const close=useCallback(()=>{
    setTask(null);
    router.refresh();
  },[router]);

  const onClickCapture=(event:MouseEvent<HTMLDivElement>)=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const element=event.target;
    if(!(element instanceof Element))return;
    const link=element.closest<HTMLAnchorElement>('a[href]');
    if(link&&(!workspace.current?.contains(link)||link.target==='_blank'||link.hasAttribute('download')))return;
    const card=element.closest<HTMLElement>('[data-task-card]');
    if(card?.dataset.taskDrag==='1'&&event.detail>0){
      event.preventDefault();event.stopPropagation();return;
    }
    // Preserve status selectors, buttons, editable fields and links to other resources.
    if(!link&&(!card||!workspace.current?.contains(card)||
      element.closest('button,input,select,textarea,summary,details,[role="button"],[contenteditable="true"]')))return;
    const id=link
      ?taskIdForOverlay(link.href,window.location.href)
      :taskIdForOverlay('/projetos/tarefas/'+(card?.dataset.taskId??''),window.location.href);
    if(!id)return;
    event.preventDefault();
    event.stopPropagation();
    const header=card?.querySelector<HTMLElement>('h2,h3,[data-task-title]');
    const title=(card?.dataset.taskTitle||link?.getAttribute('aria-label')?.replace(/^Abrir detalhes (da tarefa |de )/i,'')
      ||header?.textContent||link?.textContent||'Detalhes da tarefa').trim();
    const siblings=Array.from(workspace.current?.querySelectorAll<HTMLElement>('[data-task-card]')??[])
      .filter(node=>node.getClientRects().length>0)
      .map(node=>({id:node.dataset.taskId??'',title:node.dataset.taskTitle??''}))
      .filter(item=>taskPath.test('/projetos/tarefas/'+item.id));
    setTask({id,title,siblings});
  };

  const {previous,next}=task?taskNeighbors(task.siblings,task.id):{previous:null,next:null};
  const switchTask=(item:TaskCardLink)=>setTask(current=>current?{...current,id:item.id,title:item.title}:current);

  return <>
    <div ref={workspace} onClickCapture={onClickCapture}>{children}</div>
    {!task&&modal}
    {task&&<DetailOverlay
      title={task.title}
      eyebrow="Projetos e Tarefas"
      subtitle="Ficha da tarefa · painel ao fundo"
      fullHref={'/projetos/tarefas/'+task.id}
      onClose={close}
      previousAction={previous?{label:previous.title,onClick:()=>switchTask(previous)}:undefined}
      nextAction={next?{label:next.title,onClick:()=>switchTask(next)}:undefined}
      panelClassName="sm:h-[90dvh] sm:w-[86vw] sm:max-w-[1240px]"
      backdropClassName="bg-black/55 backdrop-blur-[4px]"
      bodyClassName="min-h-0 flex-1 overflow-hidden bg-bg">
      <iframe
        ref={taskFrame}
        key={task.id}
        title={'Detalhes da tarefa '+task.title}
        src={'/projetos/tarefas/'+task.id+'?taskOverlay=1'}
        className="h-full w-full border-0 bg-bg"
      />
    </DetailOverlay>}
  </>;
}
