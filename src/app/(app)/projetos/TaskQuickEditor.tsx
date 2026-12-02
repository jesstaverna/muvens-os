'use client';

import {useState} from 'react';
import type {FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import {Check, X} from 'lucide-react';
import {PRIORITY} from '@/lib/domain';
import {hasQuickTaskChanges,type QuickTaskSnapshot,type QuickTaskChange} from '@/lib/projects/task-quick-edit';
import type {TaskBoardPerson} from '@/lib/projects/task-board-people';
import {updateTaskFromCard} from './task-quick-edit-actions';

export function TaskQuickEditor({
  task,people,onClose,onSaved
}:{
  task:QuickTaskSnapshot&{id:string;assignee:string|null};
  people:TaskBoardPerson[];
  onClose:()=>void;
  onSaved:(message:string)=>void;
}){
  const router=useRouter();
  const original:QuickTaskSnapshot={
    status:task.status,assignee_id:task.assignee_id,due_on:task.due_on,priority:task.priority
  };
  const [assignee,setAssignee]=useState(task.assignee_id??'');
  const [deadline,setDeadline]=useState(task.due_on??'');
  const [priority,setPriority]=useState(task.priority);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const next:QuickTaskChange={
    assignee_id:assignee||null,due_on:deadline||null,priority:priority as QuickTaskChange['priority']
  };
  const changed=hasQuickTaskChanges(original,next);
  const missing=!!task.assignee_id&&!people.some(person=>person.id===task.assignee_id);

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!changed||busy)return;
    setBusy(true);
    setError('');
    try{
      const result=await updateTaskFromCard(task.id,original,next);
      if(!result.ok){
        setError(result.message);
      }else{
        onSaved(result.message);
        router.refresh();
      }
    }catch{
      setError('Não foi possível salvar. Tente novamente.');
    }finally{
      setBusy(false);
    }
  }

  return <form aria-label="Edição rápida da tarefa" onSubmit={event=>void submit(event)}
    onKeyDown={event=>{if(event.key==='Escape'&&!busy){event.preventDefault();event.stopPropagation();onClose();}}}
    onDragStart={event=>event.stopPropagation()}
    className="space-y-3 rounded-xl border border-lime/30 bg-lime/5 p-3">
    <div className="flex items-center justify-between gap-2">
      <p className="text-[11px] font-bold text-fg">Editar tarefa</p>
      <button type="button" onClick={onClose} disabled={busy} aria-label="Fechar edição rápida"
        className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-fg disabled:opacity-40">
        <X className="h-4 w-4" aria-hidden/>
      </button>
    </div>
    <label className="block text-[11px] font-semibold text-muted">
      Responsável principal
      <select value={assignee} autoFocus onChange={event=>setAssignee(event.target.value)}
        disabled={busy} className="input mt-1 !w-full !py-2 !text-xs">
        <option value="">Sem responsável</option>
        {missing&&<option value={task.assignee_id!} disabled>{task.assignee??'Integrante indisponível'} (indisponível)</option>}
        {people.map(person=><option value={person.id} key={person.id}>{person.name}</option>)}
      </select>
    </label>
    <label className="block text-[11px] font-semibold text-muted">
      Prazo
      <input type="date" value={deadline} onChange={event=>setDeadline(event.target.value)}
        disabled={busy} className="input mt-1 !w-full !py-2 !text-xs"/>
    </label>
    <label className="block text-[11px] font-semibold text-muted">
      Prioridade
      <select value={priority} onChange={event=>setPriority(event.target.value)}
        disabled={busy} className="input mt-1 !w-full !py-2 !text-xs">
        {Object.entries(PRIORITY).map(([key,value])=><option key={key} value={key}>{value.label}</option>)}
      </select>
    </label>
    <p className="text-[10px] leading-4 text-muted">A edição rápida altera somente o responsável principal, o prazo e a prioridade. Os demais participantes são mantidos.</p>
    {error&&<p role="alert" className="rounded-lg border border-danger/20 bg-danger/10 px-2 py-2 text-[11px] text-danger">{error}</p>}
    <div className="flex justify-end gap-2">
      <button type="button" disabled={busy} onClick={onClose}
        className="btn btn-sm !text-[11px]">Cancelar</button>
      <button type="submit" disabled={!changed||busy}
        className="btn btn-primary btn-sm inline-flex items-center gap-1 !text-[11px] disabled:opacity-40">
        <Check className="h-3.5 w-3.5" aria-hidden/>
        {busy?'Salvando...':'Salvar'}
      </button>
    </div>
  </form>;
}
