'use client';

import {useRouter} from 'next/navigation';
import {useState,type ReactNode} from 'react';
import type {QualificationSaveResult} from './qualification-actions';

/**
 * Ações comerciais internas continuam no contexto do modal e informam erros
 * sem acionar os redirects das páginas tradicionais.
 */
export function ProspectInlineForm({
 embedded,action,inlineAction,children,className
}:{
 embedded:boolean;
 action?:(formData:FormData)=>Promise<void>;
 inlineAction:(formData:FormData)=>Promise<QualificationSaveResult>;
 children:ReactNode;
 className?:string;
}){
 const router=useRouter();
 const [result,setResult]=useState<QualificationSaveResult|null>(null);
 async function save(formData:FormData){
  setResult(null);
  try{
   const next=await inlineAction(formData);
   setResult(next);
   if(next.ok)router.refresh();
  }catch{
   setResult({ok:false,message:'Erro ao salvar. Verifique sua conexão e tente novamente.'});
  }
 }
 if(!embedded)return <form action={action} className={className}>{children}</form>;
 return <form action={save} className={className}>
  {children}
  {result&&<p role={result.ok?'status':'alert'}
   className={'mt-3 rounded-lg border px-3 py-2 text-xs '+
    (result.ok?'border-lime/30 bg-lime/10 text-fg':'border-amber-500/40 bg-amber-500/10 text-warn')}>
   {result.message}
  </p>}
 </form>;
}
