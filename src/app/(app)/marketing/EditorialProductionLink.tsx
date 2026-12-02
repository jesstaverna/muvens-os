'use client';

import {useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ArrowUpRight,CheckCircle2,Link2,Plus,Unlink} from 'lucide-react';
import {createEditorialTask,attachEditorialTask,detachEditorialTask} from './editorial-task-actions';
import {TASK_STATUS} from '@/lib/domain';
import {taskCode} from '@/lib/projects/task-label';

export type ProductionProject={id:string;name:string};
export type ProductionPerson={id:string;name:string};
export type ProductionTask={
  id:string;project_id:string;title:string;task_number:number|null;
  status:string;due_on:string|null;assignee_id:string|null;
};
export type ProductionData={
  projects:ProductionProject[];
  people:ProductionPerson[];
  tasks:ProductionTask[];
  linkedTaskIds:string[];
};

export function EditorialProductionLink({activityId,linkedId,production,canEdit}:{
  activityId:string;linkedId:string|null;production:ProductionData|null;canEdit:boolean;
}){
  const router=useRouter();
  const [currentId,setCurrentId]=useState<string|null>(linkedId);
  const [mode,setMode]=useState<'create'|'attach'>('create');
  const [projectId,setProjectId]=useState(production?.projects[0]?.id??'');
  const [assigneeId,setAssigneeId]=useState('');
  const [dueOn,setDueOn]=useState('');
  const [search,setSearch]=useState('');
  const [taskId,setTaskId]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [isError,setIsError]=useState(false);

  useEffect(()=>{setCurrentId(linkedId);},[linkedId]);
  const current=production?.tasks.find(task=>task.id===currentId);
  const available=useMemo(()=>production?.tasks.filter(task=>
    !production.linkedTaskIds.includes(task.id)
    &&(!projectId||task.project_id===projectId)
    &&(!search.trim()||[task.title,taskCode(task.task_number)]
      .some(text=>text.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'))))
  )??[],[production,projectId,search]);
  if(!production)return null;

  async function perform(type:'create'|'attach'|'detach'){
    if(busy)return;
    if(type==='detach'&&!currentId)return;
    if(type==='detach'&&!window.confirm('Desvincular este conteúdo? A tarefa e todo o histórico permanecerão no projeto.'))return;
    setBusy(true);
    setMessage('');
    setIsError(false);
    try{
      const result=type==='create'?await createEditorialTask(activityId,projectId,dueOn,assigneeId)
        :type==='attach'?await attachEditorialTask(activityId,taskId)
        :await detachEditorialTask(activityId,currentId!);
      setMessage(result.message);
      setIsError(!result.ok);
      if(result.ok){
        setCurrentId(type==='detach'?null:result.taskId??null);
        if(type==='detach')setTaskId('');
        router.refresh();
      }
    }catch{
      setMessage('A conexão falhou. Nenhuma alteração foi confirmada.');
      setIsError(true);
    }finally{setBusy(false);}
  }

  return <section className="mt-6 border-t border-line pt-5" aria-label="Tarefa de produção vinculada">
    <div className="flex items-center gap-2">
      <Link2 className="h-4 w-4 text-muted" aria-hidden/>
      <h3 className="text-[13px] font-semibold">Produção vinculada</h3>
    </div>
    {currentId?
      <div className="mt-3 rounded-xl border border-lime/35 bg-lime/5 p-3">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-fg">
          <CheckCircle2 className="h-3.5 w-3.5 text-lime"/> Tarefa vinculada
        </div>
        <p className="break-words text-[13px] font-semibold">
          {current?taskCode(current.task_number)+' · '+current.title:'Tarefa '+currentId.slice(0,8)}
        </p>
        {current&&<div className="mt-2 space-y-1 text-[11px] text-muted">
          <p>Etapa: {TASK_STATUS[current.status]?.label??current.status}</p>
          <p>Prazo da produção: {current.due_on?current.due_on.split('-').reverse().join('/'):'Não definido'}</p>
        </div>}
        <Link className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold underline underline-offset-2"
          href={'/projetos/tarefas/'+currentId}>
          Abrir tarefa <ArrowUpRight className="h-3.5 w-3.5"/>
        </Link>
        {canEdit&&<button type="button" onClick={()=>void perform('detach')} disabled={busy}
          className="mt-3 flex items-center gap-1.5 text-[11px] text-muted underline underline-offset-2 hover:text-danger disabled:opacity-50">
          <Unlink className="h-3 w-3"/> Desvincular sem excluir
        </button>}
      </div>
      :canEdit?<div className="mt-3 space-y-3">
        <p className="text-[11px] leading-5 text-muted">Conecte este conteúdo a uma demanda real de produção. O briefing editorial continua sendo a referência.</p>
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-subtle p-1">
          <button type="button" onClick={()=>setMode('create')} aria-pressed={mode==='create'}
            className={'rounded-md px-2 py-2 text-[11px] font-semibold '+(mode==='create'?'bg-surface shadow-sm':'text-muted hover:text-fg')}>
            <Plus className="mr-1 inline h-3 w-3"/> Criar tarefa
          </button>
          <button type="button" onClick={()=>setMode('attach')} aria-pressed={mode==='attach'}
            className={'rounded-md px-2 py-2 text-[11px] font-semibold '+(mode==='attach'?'bg-surface shadow-sm':'text-muted hover:text-fg')}>
            <Link2 className="mr-1 inline h-3 w-3"/> Vincular existente
          </button>
        </div>
        <label className="block text-[11px] font-medium text-muted">
          Projeto MUVENS
          <select className="input mt-1.5 !w-full !py-2 !text-xs" value={projectId} disabled={busy}
            onChange={e=>{setProjectId(e.target.value);setTaskId('');}}>
            {production.projects.length===0?<option value="">Sem projetos disponíveis</option>:
              production.projects.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}
          </select>
        </label>
        {mode==='create'?<>
          <label className="block text-[11px] font-medium text-muted">
            Prazo de produção (opcional)
            <input type="date" className="input mt-1.5 !w-full !py-2 !text-xs"
              value={dueOn} disabled={busy} onChange={e=>setDueOn(e.target.value)}/>
          </label>
          <label className="block text-[11px] font-medium text-muted">
            Responsável (opcional)
            <select className="input mt-1.5 !w-full !py-2 !text-xs" value={assigneeId} disabled={busy}
              onChange={e=>setAssigneeId(e.target.value)}>
              <option value="">Definir depois</option>
              {production.people.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}
            </select>
          </label>
          <button type="button" disabled={busy||!projectId} onClick={()=>void perform('create')}
            className="btn btn-primary !w-full !py-2.5 !text-xs disabled:opacity-50">
            {busy?'Salvando...':'Criar e vincular tarefa'}
          </button>
        </>:<>
          <label className="block text-[11px] font-medium text-muted">
            Localizar tarefa
            <input type="search" value={search} disabled={busy} onChange={e=>setSearch(e.target.value)}
              placeholder="Buscar pelo título ou número" className="input mt-1.5 !w-full !py-2 !text-xs"/>
          </label>
          <select aria-label="Tarefa existente" value={taskId} disabled={busy}
            className="input !w-full !py-2 !text-xs" onChange={e=>setTaskId(e.target.value)}>
            <option value="">Selecione uma tarefa livre</option>
            {available.map(task=><option key={task.id} value={task.id}>{taskCode(task.task_number)} {task.title}</option>)}
          </select>
          {!available.length&&<p className="text-[11px] text-muted">Não há tarefas livres para este filtro.</p>}
          <button type="button" disabled={busy||!taskId} onClick={()=>void perform('attach')}
            className="btn btn-primary !w-full !py-2.5 !text-xs disabled:opacity-50">
            {busy?'Salvando...':'Vincular tarefa selecionada'}
          </button>
        </>}
        <p className="text-[11px] leading-5 text-muted">A data de publicação e o prazo de produção são independentes. Nenhuma etapa será movida automaticamente.</p>
      </div>
      :<p className="mt-2 text-xs text-muted">Ainda não há tarefa de produção vinculada.</p>}
    {message&&<p role={isError?'alert':'status'} aria-live="polite"
      className={'mt-3 rounded-lg px-3 py-2 text-[11px] leading-5 '+(isError?'bg-amber-500/10 text-warn':'bg-lime/10 text-fg')}>
      {message}
    </p>}
  </section>;
}
