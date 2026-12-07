'use client';

import {useRouter} from 'next/navigation';
import {useState,useTransition,type ReactNode} from 'react';
import {moveTask,type InlineTaskResult} from './actions';
import {TASK_FLOW,TASK_STATUS} from '@/lib/domain';

/** Mantém as mutações cotidianas dentro do detalhe sobre o Kanban. */
export function TaskActionForm({
  embedded,action,inlineAction,children,className,
}:{
  embedded:boolean;
  action:(data:FormData)=>Promise<void>;
  inlineAction:(data:FormData)=>Promise<InlineTaskResult>;
  children:ReactNode;
  className?:string;
}){
  const router=useRouter();
  const [result,setResult]=useState<InlineTaskResult|null>(null);
  if(!embedded)return <form action={action} className={className}>{children}</form>;

  async function save(data:FormData){
    setResult(null);
    try{
      const response=await inlineAction(data);
      setResult(response);
      if(response.ok)router.refresh();
    }catch{
      setResult({ok:false,message:'Erro ao salvar. Confira a conexão e tente novamente.'});
    }
  }
  return <form action={save} className={className}>
    {children}
    {result&&<p role={result.ok?'status':'alert'}
      className={'rounded-lg border px-3 py-2 text-xs '+
        (result.ok?'border-lime/30 bg-lime/10 text-fg':'border-amber-500/40 bg-amber-500/10 text-warn')}>
      {result.message}
    </p>}
  </form>;
}

/** Permite mover para qualquer coluna do Kanban sem fechar o detalhe da tarefa. */
export function TaskStageSelect({taskId,currentStatus}:{taskId:string;currentStatus:string}){
  const router=useRouter();
  const [destination,setDestination]=useState(currentStatus);
  const [pending,startTransition]=useTransition();
  const [result,setResult]=useState<InlineTaskResult|null>(null);
  return <form className="mt-4 space-y-2 border-t border-line pt-4" onSubmit={event=>{
    event.preventDefault();
    if(pending||destination===currentStatus||!TASK_FLOW.some(stage=>stage===destination))return;
    if((destination==='aprovado'||currentStatus==='entregue'||currentStatus==='cancelada')&&
      !window.confirm(destination==='aprovado'?'O cliente aprovou esta peça?':'Reabrir esta tarefa?'))return;
    setResult(null);
    startTransition(async()=>{
      try{
        const error=await moveTask(taskId,destination);
        if(error){setResult({ok:false,message:error});return;}
        setResult({ok:true,message:'Tarefa movida.'});
        router.refresh();
      }catch{
        setResult({ok:false,message:'Não foi possível mover a tarefa. Tente novamente.'});
      }
    });
  }}>
    <label className="block space-y-1.5 text-xs font-semibold">
      <span>Mover para a coluna</span>
      <select aria-label="Mover para a coluna" className="input w-full" value={destination} disabled={pending} onChange={event=>{setDestination(event.target.value);setResult(null);}}>
        {!TASK_FLOW.some(stage=>stage===currentStatus)&&<option value={currentStatus} disabled>{TASK_STATUS[currentStatus]?.label??currentStatus}</option>}
        {TASK_FLOW.map(stage=><option key={stage} value={stage}>{TASK_STATUS[stage].label}</option>)}
      </select>
    </label>
    <button type="submit" className="btn btn-primary btn-sm w-full" disabled={pending||destination===currentStatus}>
      {pending?'Movendo…':'Mover tarefa'}
    </button>
    {result&&<p role={result.ok?'status':'alert'} className={'text-xs '+(result.ok?'text-fg':'text-danger')}>{result.message}</p>}
  </form>;
}
