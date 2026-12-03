'use client';

import {useEffect,useId,useRef,useState,type KeyboardEvent,type ReactNode} from 'react';
import {AlignLeft,CheckSquare,MessageCircle} from 'lucide-react';

type TaskTab='descricao'|'etapas'|'comentarios';
const TABS=[
  {value:'descricao' as const,label:'Descrição',Icon:AlignLeft},
  {value:'etapas' as const,label:'Etapas',Icon:CheckSquare},
  {value:'comentarios' as const,label:'Comentários',Icon:MessageCircle},
] as const;

export function TaskDetailLayout({
  taskId,description,steps,comments,sidebar,commentCount,stepCount,doneCount,
}:{
  taskId:string;
  description:ReactNode;
  steps:ReactNode;
  comments:ReactNode;
  sidebar:ReactNode;
  commentCount:number;
  stepCount:number;
  doneCount:number;
}){
  const id=useId();
  const [tab,setTab]=useState<TaskTab>('descricao');
  const buttons=useRef<Array<HTMLButtonElement|null>>([]);

  useEffect(()=>{
    const readTab=()=>{
      const fragment=window.location.hash.slice(1);
      const fromLink=TABS.find(item=>fragment===item.value);
      if(fromLink){setTab(fromLink.value);return;}
      try{
        const value=sessionStorage.getItem('muvens-task-active-tab:'+taskId);
        if(value&&TABS.some(item=>item.value===value))setTab(value as TaskTab);
      }catch{ /* Navegador sem sessionStorage */ }
    };
    readTab();
    window.addEventListener('hashchange',readTab);
    return()=>window.removeEventListener('hashchange',readTab);
  },[taskId]);

  function selectTab(value:TaskTab){
    setTab(value);
    try{sessionStorage.setItem('muvens-task-active-tab:'+taskId,value);}catch{}
    // Navegação direta para /tarefa#comentarios continua possível.
    window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search+'#'+value);
  }
  function onTabKey(event:KeyboardEvent<HTMLButtonElement>,index:number){
    const next=event.key==='ArrowRight'?(index+1)%TABS.length:
      event.key==='ArrowLeft'?(index+TABS.length-1)%TABS.length:
      event.key==='Home'?0:event.key==='End'?TABS.length-1:-1;
    if(next<0)return;
    event.preventDefault();
    selectTab(TABS[next].value);
    buttons.current[next]?.focus();
  }
  const badges:Record<TaskTab,string>={
    descricao:'',
    etapas:stepCount>0?doneCount+'/'+stepCount:'',
    comentarios:commentCount>0?String(commentCount):'',
  };
  return <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-5">
    <div className="order-2 min-w-0 xl:order-1">
      <div role="tablist" aria-label="Detalhes da tarefa"
        className="sticky top-0 z-20 mb-4 flex min-w-0 gap-1 rounded-2xl border border-line bg-surface/95 p-1.5 shadow-sm backdrop-blur-sm">
        {TABS.map((item,index)=><button type="button" key={item.value}
          ref={node=>{buttons.current[index]=node;}}
          role="tab" id={id+'-tab-'+item.value} aria-controls={id+'-panel-'+item.value}
          aria-selected={tab===item.value}
          tabIndex={tab===item.value?0:-1}
          onKeyDown={event=>onTabKey(event,index)}
          onClick={()=>selectTab(item.value)}
          className={'flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-3 text-[12px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime sm:text-sm '+
            (tab===item.value?'bg-lime text-black':'text-muted hover:bg-subtle hover:text-fg')}>
          <item.Icon aria-hidden className="h-4 w-4 shrink-0"/>
          <span className="truncate">{item.label}</span>
          {badges[item.value]&&<span className={'hidden rounded-md px-1.5 text-[10px] tabular-nums sm:inline '+
            (tab===item.value?'bg-black/10':'bg-subtle')}>{badges[item.value]}</span>}
        </button>)}
      </div>
      <section id={id+'-panel-descricao'} role="tabpanel" aria-labelledby={id+'-tab-descricao'}
        hidden={tab!=='descricao'} className="min-w-0 space-y-4">
        {description}
      </section>
      <section id={id+'-panel-etapas'} role="tabpanel" aria-labelledby={id+'-tab-etapas'}
        hidden={tab!=='etapas'} className="min-w-0 space-y-4">
        {steps}
      </section>
      <section id={id+'-panel-comentarios'} role="tabpanel" aria-labelledby={id+'-tab-comentarios'}
        hidden={tab!=='comentarios'} className="min-w-0 space-y-4">
        {comments}
      </section>
    </div>
    <aside aria-label="Etapa e informações da tarefa" className="order-1 min-w-0 space-y-3 xl:order-2 xl:sticky xl:top-3 xl:self-start">
      {sidebar}
    </aside>
  </div>;
}
