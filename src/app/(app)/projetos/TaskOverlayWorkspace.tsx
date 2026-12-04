'use client';

import {useRouter} from 'next/navigation';
import {useCallback,useRef,useState,type MouseEvent,type ReactNode} from 'react';
import {DetailOverlay} from '@/components/DetailOverlay';

type OpenTask={id:string;title:string};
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
    setTask({id,title});
  };

  return <>
    <div ref={workspace} onClickCapture={onClickCapture}>{children}</div>
    {!task&&modal}
    {task&&<DetailOverlay
      title={task.title}
      eyebrow="Projetos e Tarefas"
      subtitle="Ficha da tarefa · painel ao fundo"
      fullHref={'/projetos/tarefas/'+task.id}
      onClose={close}
      panelClassName="sm:h-[90dvh] sm:w-[86vw] sm:max-w-[1240px]"
      backdropClassName="bg-black/55 backdrop-blur-[4px]"
      bodyClassName="min-h-0 flex-1 overflow-hidden bg-bg">
      <iframe
        key={task.id}
        title={'Detalhes da tarefa '+task.title}
        src={'/projetos/tarefas/'+task.id+'?taskOverlay=1'}
        className="h-full w-full border-0 bg-bg"
      />
    </DetailOverlay>}
  </>;
}
