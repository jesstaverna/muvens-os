'use client';

import {useEffect,useId,useRef,useState} from 'react';
import type {KeyboardEvent,ReactNode} from 'react';
import {AlignLeft,CheckSquare,MessageCircle} from 'lucide-react';

type Tab='descricao'|'etapas'|'comentarios';
const TABS=[
  {key:'descricao',label:'Descrição',Icon:AlignLeft},
  {key:'etapas',label:'Etapas',Icon:CheckSquare},
  {key:'comentarios',label:'Comentários',Icon:MessageCircle}
] as const;

export function TaskDetailLayout({description,steps,comments,sidebar,commentCount,stepCount,doneCount}:{
  description:ReactNode;steps:ReactNode;comments:ReactNode;sidebar:ReactNode;
  commentCount:number;stepCount:number;doneCount:number;
}){
  const id=useId();
  const [tab,setTab]=useState<Tab>('descricao');
  const buttons=useRef<Array<HTMLButtonElement|null>>([]);
  useEffect(()=>{
    if(window.location.hash==='#comentarios')setTab('comentarios');
    const change=()=>{if(window.location.hash==='#comentarios')setTab('comentarios');};
    window.addEventListener('hashchange',change);
    return ()=>window.removeEventListener('hashchange',change);
  },[]);
  function keyboard(e:KeyboardEvent<HTMLButtonElement>,index:number){
    const next=e.key==='ArrowRight'?(index+1)%TABS.length:
      e.key==='ArrowLeft'?(index-1+TABS.length)%TABS.length:
      e.key==='Home'?0:e.key==='End'?TABS.length-1:-1;
    if(next>=0){
      e.preventDefault();
      setTab(TABS[next].key);
      buttons.current[next]?.focus();
    }
  }
  const counts:Record<Tab,string>={
    descricao:'',
    etapas:stepCount?doneCount+'/'+stepCount:'',
    comentarios:commentCount?String(commentCount):'',
  };
  return <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_290px] 2xl:grid-cols-[minmax(0,1fr)_318px]">
    <div className="min-w-0">
      <div role="tablist" aria-label="Detalhes da tarefa"
        className="sticky top-0 z-10 mb-5 flex gap-1 rounded-xl border border-line bg-surface p-1.5 shadow-sm">
        {TABS.map((item,index)=><button key={item.key}
          ref={element=>{buttons.current[index]=element;}} type="button"
          role="tab" aria-selected={tab===item.key}
          aria-controls={id+'-'+item.key} id={id+'-tab-'+item.key}
          tabIndex={tab===item.key?0:-1}
          onClick={()=>setTab(item.key)} onKeyDown={e=>keyboard(e,index)}
          className={'flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-xs font-semibold transition sm:text-sm '+
            (tab===item.key?'bg-[#DCEA1E] text-[#13160D]':'text-muted hover:bg-subtle hover:text-fg')}>
          <item.Icon className="h-4 w-4 shrink-0" aria-hidden/>
          <span className="truncate">{item.label}</span>
          {counts[item.key]&&<span className={'rounded-md px-1.5 text-[10px] tabular-nums '+
            (tab===item.key?'bg-black/10':'bg-subtle')}>{counts[item.key]}</span>}
        </button>)}
      </div>
      <section role="tabpanel" aria-labelledby={id+'-tab-descricao'} id={id+'-descricao'}
        hidden={tab!=='descricao'} className="min-w-0 space-y-5">
        {description}
      </section>
      <section role="tabpanel" aria-labelledby={id+'-tab-etapas'} id={id+'-etapas'}
        hidden={tab!=='etapas'} className="min-w-0 space-y-5">
        {steps}
      </section>
      <section role="tabpanel" aria-labelledby={id+'-tab-comentarios'} id={id+'-comentarios'}
        hidden={tab!=='comentarios'} className="min-w-0 space-y-5">
        {comments}
      </section>
    </div>
    <aside aria-label="Etapa e informações da tarefa" className="min-w-0 space-y-4 xl:sticky xl:top-5">
      {sidebar}
    </aside>
  </div>;
}
