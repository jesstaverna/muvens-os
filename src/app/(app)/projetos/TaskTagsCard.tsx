'use client';

import {useRouter} from 'next/navigation';
import {useState,useTransition,type FormEvent} from 'react';
import {Plus,Tag,X,Check} from 'lucide-react';
import {createTaskTag,toggleTaskTag,TASK_TAG_COLORS} from './task-tag-actions';

export type TaskTagRecord={id:string;name:string;color:string};

export function TaskTagsCard({
  taskId,tags,assignedIds,canEdit
}:{
  taskId:string;
  tags:TaskTagRecord[];
  assignedIds:string[];
  canEdit:boolean;
}){
  const router=useRouter();
  const [pending,startTransition]=useTransition();
  const [creating,setCreating]=useState(false);
  const [name,setName]=useState('');
  const [color,setColor]=useState<(typeof TASK_TAG_COLORS)[number]>('#B6A2F6');
  const [message,setMessage]=useState('');
  const [error,setError]=useState(false);
  const assigned=new Set(assignedIds);
  const selected=tags.filter(t=>assigned.has(t.id));
  const remaining=tags.filter(t=>!assigned.has(t.id));

  function change(tagId:string,enabled:boolean){
    setMessage('');setError(false);
    startTransition(async()=>{
      try{
        const result=await toggleTaskTag(taskId,tagId,enabled);
        setError(!result.ok);setMessage(result.message);
        if(result.ok)router.refresh();
      }catch{
        setError(true);setMessage('Não foi possível atualizar as tags.');
      }
    });
  }

  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(pending)return;
    const fd=new FormData();
    fd.set('name',name);fd.set('color',color);
    setMessage('');setError(false);
    startTransition(async()=>{
      try{
        const result=await createTaskTag(taskId,fd);
        setError(!result.ok);setMessage(result.message);
        if(result.ok){setName('');setCreating(false);router.refresh();}
      }catch{
        setError(true);setMessage('Não foi possível criar a tag.');
      }
    });
  }

  return <section aria-label="Tags da tarefa" className="card !p-4">
    <div className="flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-[13px] font-semibold">
        <Tag className="h-4 w-4 text-lime" aria-hidden/>Tags
      </h3>
      {canEdit&&<button type="button" onClick={()=>setCreating(!creating)}
        disabled={pending} aria-expanded={creating}
        className="inline-flex items-center gap-1 text-[11px] font-semibold text-lime hover:underline">
        <Plus className="h-3.5 w-3.5" aria-hidden/>{creating?'Fechar':'Criar tag'}
      </button>}
    </div>
    <div className="mt-3 flex flex-wrap gap-1.5">
      {selected.map(tag=><span key={tag.id}
        className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold"
        style={{borderColor:tag.color+'77',backgroundColor:tag.color+'22'}}>
        <span aria-hidden className="h-2 w-2 rounded-full" style={{backgroundColor:tag.color}}/>
        <span>{tag.name}</span>
        {canEdit&&<button type="button" disabled={pending}
          aria-label={'Remover tag '+tag.name} title="Remover desta tarefa"
          onClick={()=>change(tag.id,false)} className="ml-1 rounded-sm text-muted hover:text-fg">
          <X className="h-3.5 w-3.5" aria-hidden/>
        </button>}
      </span>)}
      {!selected.length&&<p className="text-xs text-muted">Nenhuma tag atribuída.</p>}
    </div>
    {canEdit&&remaining.length>0&&<details className="mt-3 border-t border-line pt-3">
      <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-fg">
        Adicionar tag existente ({remaining.length})
      </summary>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {remaining.map(tag=><button type="button" key={tag.id}
          onClick={()=>change(tag.id,true)} disabled={pending}
          aria-label={'Adicionar tag '+tag.name}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2 py-1.5 text-xs hover:border-lime/50">
          <span aria-hidden className="h-2 w-2 rounded-full" style={{backgroundColor:tag.color}}/>
          {tag.name}
          <Plus className="h-3 w-3 text-muted" aria-hidden/>
        </button>)}
      </div>
    </details>}
    {canEdit&&creating&&<form onSubmit={submit} className="mt-3 space-y-3 rounded-xl border border-line bg-subtle/40 p-3">
      <label className="block text-xs font-semibold">Nome da tag
        <input value={name} onChange={e=>setName(e.target.value)}
          maxLength={32} minLength={2} required placeholder="Ex.: Revisão urgente"
          className="input mt-1" />
      </label>
      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold">Cor</legend>
        <div className="flex flex-wrap gap-2">
          {TASK_TAG_COLORS.map(value=><label key={value}
            className="relative inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full"
            style={{backgroundColor:value}} title={'Cor '+value}>
            <input type="radio" name="color" value={value} checked={color===value}
              onChange={()=>setColor(value)} className="sr-only"/>
            {color===value&&<Check className="h-4 w-4 text-black" aria-hidden/>}
            <span className="sr-only">Selecionar cor {value}</span>
          </label>)}
        </div>
      </fieldset>
      <button type="submit" disabled={pending} className="btn btn-sm btn-primary">
        {pending?'Salvando…':'Criar e aplicar tag'}
      </button>
    </form>}
    {message&&<p className={'mt-3 text-[11px] '+(error?'text-warn':'text-muted')} role={error?'alert':'status'}>
      {message}
    </p>}
  </section>;
}
