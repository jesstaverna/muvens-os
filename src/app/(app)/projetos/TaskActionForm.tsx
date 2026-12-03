'use client';

import {useRouter} from 'next/navigation';
import {useState,type ReactNode} from 'react';
import type {InlineTaskResult} from './actions';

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
