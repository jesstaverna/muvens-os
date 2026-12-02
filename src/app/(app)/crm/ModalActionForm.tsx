'use client';

import {useRouter} from 'next/navigation';
import {useState,type ReactNode} from 'react';
import type {InlineLeadActionResult} from './actions';

/** Mantém o overlay aberto nas edições e evita o redirect legado para a ficha completa. */
export function ModalActionForm({
  action,children,className,
}:{
  action:(formData:FormData)=>Promise<InlineLeadActionResult>;
  children:ReactNode;className?:string;
}){
  const router=useRouter();
  const [feedback,setFeedback]=useState<InlineLeadActionResult|null>(null);

  async function submit(fd:FormData){
    setFeedback(null);
    try{
      const result=await action(fd);
      setFeedback(result);
      if(result.ok)router.refresh();
    }catch{
      setFeedback({ok:false,message:'Não foi possível salvar. Confira sua conexão e tente novamente.'});
    }
  }

  return <form action={submit} className={className}>
    {children}
    {feedback&&<p role={feedback.ok?'status':'alert'}
      className={'mt-3 rounded-lg border px-3 py-2 text-xs '+
        (feedback.ok?'border-lime/30 bg-lime/10 text-fg':'border-danger/30 bg-danger/10 text-danger')}>
      {feedback.message}
    </p>}
  </form>;
}
