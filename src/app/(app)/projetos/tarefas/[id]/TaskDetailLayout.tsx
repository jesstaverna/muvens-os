'use client';

import {useEffect,useId,useRef,useState,type KeyboardEvent,type ReactNode} from 'react';
import {AlignLeft,CheckSquare,MessageCircle,Clock3,Paperclip,History,ShieldCheck,UsersRound,ChevronDown} from 'lucide-react';

type TaskTab='descricao'|'comentarios'|'checklist'|'horas'|'arquivos'|'historico'|'aprovacao';
const TABS=[
  {value:'descricao' as const,label:'Descrição',Icon:AlignLeft},
  {value:'comentarios' as const,label:'Comentários',Icon:MessageCircle},
  {value:'checklist' as const,label:'Checklist',Icon:CheckSquare},
  {value:'horas' as const,label:'Horas',Icon:Clock3},
  {value:'arquivos' as const,label:'Arquivos',Icon:Paperclip},
  {value:'historico' as const,label:'Histórico',Icon:History},
  {value:'aprovacao' as const,label:'Aprovação',Icon:ShieldCheck},
] as const;

export function TaskDetailLayout({
  taskId,description,comments,checklist,hours,files,history,approval,sidebar,
  commentCount,stepCount,doneCount,fileCount=0,historyCount=0,
}:{
  taskId:string;
  description:ReactNode;comments:ReactNode;checklist:ReactNode;hours:ReactNode;
  files:ReactNode;history:ReactNode;approval:ReactNode;sidebar:ReactNode;
  commentCount:number;stepCount:number;doneCount:number;fileCount?:number;historyCount?:number;
}){
  const id=useId();
  const [tab,setTab]=useState<TaskTab>('descricao');
  const [showDetails,setShowDetails]=useState(false);
  const buttons=useRef<Array<HTMLButtonElement|null>>([]);

  useEffect(()=>{
    const readTab=()=>{
      const fragment=window.location.hash.slice(1);
      const normalized=fragment==='etapas'?'checklist':fragment;
      const fromLink=TABS.find(item=>normalized===item.value);
      if(fromLink){setTab(fromLink.value);return;}
      try{
        const value=sessionStorage.getItem('muvens-task-active-tab:'+taskId);
        if(value&&TABS.some(item=>item.value===value))setTab(value as TaskTab);
      }catch{/* navegador sem armazenamento */}
    };
    readTab();
    window.addEventListener('hashchange',readTab);
    return()=>window.removeEventListener('hashchange',readTab);
  },[taskId]);

  function selectTab(value:TaskTab){
    setTab(value);
    try{sessionStorage.setItem('muvens-task-active-tab:'+taskId,value);}catch{}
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
    buttons.current[next]?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  const content:Record<TaskTab,ReactNode>={
    descricao:description,comentarios:comments,checklist,horas:hours,arquivos:files,
    historico:history,aprovacao:approval
  };
  const badges:Record<TaskTab,string>={
    descricao:'',
    comentarios:commentCount?String(commentCount):'',
    checklist:stepCount>0?doneCount+'/'+stepCount:'',
    horas:'',arquivos:fileCount?String(fileCount):'',
    historico:historyCount?String(historyCount):'',aprovacao:''
  };
  return <div className="grid min-w-0 items-start gap-4 min-[900px]:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_320px]">
    <button type="button" onClick={()=>setShowDetails(current=>!current)} aria-expanded={showDetails}
      aria-controls={id+'-details'} className="order-0 flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-sm font-semibold min-[900px]:hidden">
      <UsersRound className="h-4 w-4 text-lime" aria-hidden/> Detalhes e atribuições
      <ChevronDown aria-hidden className={'ml-auto h-4 w-4 text-muted transition-transform '+(showDetails?'rotate-180':'')}/>
    </button>
    <div className="order-2 min-w-0 min-[900px]:order-1">
      <div role="tablist" aria-label="Detalhes da tarefa"
        className="sticky top-0 z-20 mb-4 flex min-w-0 gap-1 overflow-x-auto border-b border-line bg-surface/95 px-1 py-1.5 backdrop-blur-sm [scrollbar-width:thin]">
        {TABS.map((item,index)=><button type="button" key={item.value}
          ref={node=>{buttons.current[index]=node;}}
          role="tab" id={id+'-tab-'+item.value} aria-controls={id+'-panel-'+item.value}
          aria-selected={tab===item.value}
          tabIndex={tab===item.value?0:-1}
          onKeyDown={event=>onTabKey(event,index)}
          onClick={()=>selectTab(item.value)}
          className={'flex shrink-0 items-center justify-center gap-1.5 border-b-2 px-2.5 py-3 text-[12px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime '+(tab===item.value?'border-lime text-lime':'border-transparent text-muted hover:text-fg')}>
          <item.Icon aria-hidden className="h-3.5 w-3.5 shrink-0"/>
          <span>{item.label}</span>
          {badges[item.value]&&<span className="rounded-md bg-subtle px-1.5 text-[10px] tabular-nums">{badges[item.value]}</span>}
        </button>)}
      </div>
      {TABS.map(item=><section key={item.value}
        id={id+'-panel-'+item.value} role="tabpanel" aria-labelledby={id+'-tab-'+item.value}
        hidden={tab!==item.value} className="min-w-0 space-y-4">
        {content[item.value]}
      </section>)}
    </div>
    <aside id={id+'-details'} aria-label="Detalhes e atribuições da tarefa"
      className={(showDetails?'block':'hidden')+' order-1 min-w-0 space-y-3 min-[900px]:order-2 min-[900px]:sticky min-[900px]:top-3 min-[900px]:block min-[900px]:max-h-[calc(100dvh-1.5rem)] min-[900px]:overflow-y-auto min-[900px]:overscroll-contain min-[900px]:self-start min-[900px]:pr-1'}>
      {sidebar}
    </aside>
  </div>;
}
