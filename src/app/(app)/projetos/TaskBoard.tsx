'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect,useRef,useState,useTransition} from 'react';
import type {DragEvent} from 'react';
import {
  CalendarDays,ChevronLeft,ChevronRight,Columns3,Flag,Clock3,ListChecks,
  Layers3,UserRound,UsersRound,AlertCircle,ArrowRight,Pencil
} from 'lucide-react';
import {taskCode} from '@/lib/projects/task-label';
import {personColumns,initials,type TaskBoardPerson} from '@/lib/projects/task-board-people';
import {TASK_STATUS,PRIORITY,fmtMinutes} from '@/lib/domain';
import {checklistPercent,type TaskCardMetricMap} from '@/lib/projects/task-card-metrics';
import {AREAS} from '@/lib/projects/board';
import {moveTask} from './actions';
import {TaskQuickEditor} from './TaskQuickEditor';
import type {QuickTaskChange} from '@/lib/projects/task-quick-edit';

export interface KTask{
  id:string;title:string;task_number:number|null;status:string;priority:QuickTaskChange['priority'];
  due_on:string|null;assignee_id:string|null;assignee:string|null;assignees:string[];
  contacts:{name:string;role:string|null}[];client:string|null;project:string|null;
  out_of_scope:boolean;late:boolean;starts_on:string|null;review_due_on:string|null;
  changes_due_on:string|null;area:string|null;origin:string;project_id:string;
  client_wait_days:number;
}
const STAGES=[
  ['solicitada','Solicitadas'],['aguardando_cliente','Aguardando cliente'],
  ['a_fazer','A fazer'],['em_andamento','Em andamento'],
  ['produzido','Produzido'],['enviado','Enviado ao cliente'],
  ['ajustes','Ajustes'],['aprovado','Aprovado'],['entregue','Entregue']
] as const;

const priorityColors:Record<string,string>={
  urgente:'bg-red-500',alta:'bg-amber-500',media:'bg-sky-500',baixa:'bg-line'
};
const priorityDot:Record<string,string>={
  urgente:'text-red-500',alta:'text-amber-500',media:'text-sky-500',baixa:'text-muted'
};

function dueLabel(iso:string|null):string{
  if(!iso)return 'Sem prazo';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return 'Prazo indisponível';
  return new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'short',timeZone:'UTC'})
    .format(new Date(iso+'T12:00:00Z')).replace(/\.$/,'');
}
function TaskAvatars({task}:{task:KTask}){
  const names=[...new Set([...(task.assignee?[task.assignee]:[]),...task.assignees])];
  if(!names.length)return <span className="inline-flex items-center gap-1 text-[11px] text-muted"><UserRound className="h-3.5 w-3.5" aria-hidden/> Sem responsável</span>;
  return <div className="flex min-w-0 items-center" title={names.join(', ')} aria-label={'Equipe: '+names.join(', ')}>
    <div className="flex shrink-0 items-center -space-x-1.5">
      {names.slice(0,3).map((name,i)=><span key={name}
        className={'grid h-7 w-7 place-items-center rounded-full border-2 border-surface text-[9px] font-bold '+
          (i===0?'bg-lime/25 text-fg':'bg-subtle text-muted')} aria-hidden>
        {initials(name)}
      </span>)}
      {names.length>3&&<span className="grid h-7 w-7 place-items-center rounded-full border-2 border-surface bg-subtle text-[9px] font-bold text-muted">+{names.length-3}</span>}
    </div>
    <span className="ml-2 max-w-[90px] truncate text-[11px] text-muted">{names[0].split(' ')[0]}</span>
  </div>;
}
function TaskCard({
  task,grouping,pending,canWrite,onMove,metrics,people
}:{
  task:KTask;grouping:'status'|'person';pending:boolean;canWrite:boolean;
  metrics:TaskCardMetricMap|null;people:TaskBoardPerson[];
  onMove:(id:string,status:string)=>void;
}){
  const detail='/projetos/tarefas/'+task.id;
  const isDelivered=task.status==='entregue';
  const label=TASK_STATUS[task.status]?.label??task.status;
  const priority=PRIORITY[task.priority]?.label??'Normal';
  const metric=metrics?.[task.id];
  const progress=metric?checklistPercent(metric):null;
  const [editing,setEditing]=useState(false);
  const [notice,setNotice]=useState('');
  const canQuickEdit=canWrite&&!pending&&!isDelivered&&task.status!=='cancelada';
  function showEditor(){if(canQuickEdit){setEditing(true);setNotice('');}}
  return <article draggable={canWrite&&!pending&&!editing&&grouping==='status'&&!isDelivered}
    onDragStart={(event:DragEvent<HTMLElement>)=>{
      if(editing||(event.target instanceof Element&&event.target.closest('a,button,input,select,textarea,summary,form'))){
        event.preventDefault();return;
      }
      event.dataTransfer.setData('text/plain',task.id);
      event.dataTransfer.effectAllowed='move';
    }}
    className={'group relative overflow-hidden rounded-xl border border-line bg-surface shadow-sm transition-[border-color,box-shadow] hover:border-lime/40 hover:shadow-md '+
      (canWrite&&!pending&&!editing&&grouping==='status'&&!isDelivered?'cursor-grab active:cursor-grabbing':'')}>
    <div className={'absolute inset-x-0 top-0 h-[3px] '+(priorityColors[task.priority]??'bg-line')}/>
    <div className="space-y-2.5 px-3.5 pb-3 pt-4">
      <div className="flex flex-wrap items-start justify-between gap-1.5">
        <span className="max-w-[190px] truncate rounded-md border border-line bg-subtle/70 px-1.5 py-0.5 text-[10px] font-semibold text-muted" title={task.client??'Interno'}>
          {task.client??'Interno'}
        </span>
        {canQuickEdit?<button type="button" onClick={showEditor}
          title="Editar prioridade" aria-label={'Editar prioridade de '+task.title}
          className={'inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[10px] font-semibold hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime '+(priorityDot[task.priority]??'text-muted')}>
          <Flag className="h-3 w-3" aria-hidden/> {priority}
        </button>:<span className={'inline-flex items-center gap-1 text-[10px] font-semibold '+(priorityDot[task.priority]??'text-muted')}
          title={'Prioridade: '+priority}>
          <Flag className="h-3 w-3" aria-hidden/> {priority}
        </span>}
      </div>
      <Link href={detail} draggable={false}
        className="block break-words text-[13px] font-semibold leading-[1.45] text-fg hover:text-lime focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime">
        {taskCode(task.task_number)&&<span className="mr-1.5 font-mono text-[10px] font-medium text-muted">{taskCode(task.task_number)}</span>}
        {task.title}
      </Link>
      {task.project&&<p className="truncate text-[11px] text-muted" title={task.project}>{task.project}</p>}
      <div className="flex flex-wrap items-center gap-1">
        {grouping==='person'&&<span className={'rounded-md px-1.5 py-0.5 text-[10px] font-medium '+(TASK_STATUS[task.status]?.tone??'bg-subtle text-muted')}>
          {label}
        </span>}
        {task.area&&<span className="rounded-md border border-line px-1.5 py-0.5 text-[10px] text-muted">
          {AREAS[task.area]??task.area}
        </span>}
        {task.origin==='cliente'&&<span className="rounded-md border border-lime/30 bg-lime/10 px-1.5 py-0.5 text-[10px] text-fg">Pedido do cliente</span>}
        {task.out_of_scope&&<span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-warn">Fora do escopo</span>}
      </div>
      <div className="space-y-1.5 rounded-lg bg-subtle/50 px-2.5 py-2">
        {metric ? <>
          <div className="flex items-center justify-between gap-2 text-[10px] text-muted">
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <ListChecks className="h-3.5 w-3.5 shrink-0" aria-hidden/>
              {metric.checklistTotal>0
                ?`Checklist ${metric.checklistDone}/${metric.checklistTotal}`
                :'Sem checklist'}
            </span>
            {progress!==null&&<span className="font-semibold tabular-nums text-fg">{progress}%</span>}
          </div>
          {progress!==null&&<div role="progressbar" aria-label={'Progresso do checklist de '+task.title}
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}
            className="h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-lime" style={{width:progress+'%'}}/>
          </div>}
          <span className="inline-flex items-center gap-1.5 text-[10px] text-muted">
            <Clock3 className="h-3.5 w-3.5" aria-hidden/>
            {metric.timeEntries>0
              ?'Horas registradas: '+fmtMinutes(metric.recordedMinutes)
              :'Sem horas registradas'}
          </span>
        </> : <span className="inline-flex items-center gap-1.5 text-[10px] text-muted">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden/> Indicadores indisponíveis
        </span>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 border-t border-line/60 pt-2.5">
        {canQuickEdit?<button type="button" onClick={showEditor}
          aria-label={'Editar responsável de '+task.title}
          title="Editar responsável principal" className="min-w-0 rounded-md text-left hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime">
          <TaskAvatars task={task}/>
        </button>:<TaskAvatars task={task}/>}
        {canQuickEdit?<button type="button" onClick={showEditor}
          aria-label={'Editar prazo de '+task.title} title="Editar prazo"
          className={'inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-semibold tabular-nums hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime '+(task.late?'text-danger':'text-muted')}>
          {task.late?<AlertCircle className="h-3.5 w-3.5" aria-hidden/>:<CalendarDays className="h-3.5 w-3.5" aria-hidden/>}
          {dueLabel(task.due_on)}
        </button>:<span className={'inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums '+(task.late&&!isDelivered?'text-danger':'text-muted')}>
          {task.late&&!isDelivered?<AlertCircle className="h-3.5 w-3.5" aria-hidden/>:<CalendarDays className="h-3.5 w-3.5" aria-hidden/>}
          {dueLabel(task.due_on)}
        </span>}
      </div>
      {notice&&<p role="status" className="rounded-lg bg-lime/10 px-2 py-1.5 text-[10px] font-medium">{notice}</p>}
      {editing&&canWrite&&<TaskQuickEditor key={task.id} task={task} people={people}
        onClose={()=>setEditing(false)}
        onSaved={message=>{setEditing(false);setNotice(message);}}/>}
      {canQuickEdit&&!editing&&<button type="button" onClick={showEditor}
        className="inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-[10px] font-semibold text-muted hover:text-fg"
        aria-label={'Editar rapidamente '+task.title}>
        <Pencil className="h-3 w-3" aria-hidden/> Editar responsável, prazo e prioridade
      </button>}
      {canWrite&&!pending&&!editing&&grouping==='status'&&!isDelivered&&<details className="border-t border-line/50 pt-2">
        <summary className="flex cursor-pointer list-none items-center justify-between rounded-md text-[10px] font-medium text-muted hover:text-fg">
          Mover para outra etapa <ArrowRight className="h-3 w-3" aria-hidden/>
        </summary>
        <label className="mt-2 block text-[10px] text-muted" htmlFor={'move-task-'+task.id}>Nova etapa</label>
        <select id={'move-task-'+task.id} value={task.status} disabled={pending}
          onChange={event=>onMove(task.id,event.target.value)}
          className="input mt-1 !w-full !py-2 !text-xs">
          {STAGES.map(([key,text])=><option key={key} value={key}>{text}</option>)}
        </select>
      </details>}
      {grouping==='person'&&<Link href={detail} className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted hover:text-fg">
        Abrir tarefa e gerenciar responsáveis <ArrowRight className="h-3 w-3" aria-hidden/>
      </Link>}
    </div>
  </article>;
}
type Column={key:string;label:string;items:KTask[];isDelivered?:boolean;person?:string|null};

export function TaskBoard({tasks,people,canWrite,grouping,links,metrics}:{
  tasks:KTask[];people:TaskBoardPerson[];canWrite:boolean;
  metrics:TaskCardMetricMap|null;
  grouping:'status'|'person';links:{status:string;person:string};
}){
  const router=useRouter();
  const [pending,start]=useTransition();
  const [error,setError]=useState<string|null>(null);
  const [over,setOver]=useState<string|null>(null);
  const [showEmpty,setShowEmpty]=useState(false);
  const [left,setLeft]=useState(false),[right,setRight]=useState(false);
  const scrollArea=useRef<HTMLDivElement|null>(null);
  const byPerson=grouping==='person';

  const taskById=new Map(tasks.map(task=>[task.id,task]));
  const columns:Column[]=byPerson
    ?personColumns(tasks,people).map(group=>({
      key:group.key,label:group.label,person:group.personId,
      items:group.taskIds.flatMap(id=>{
        const task=taskById.get(id);
        return task?[task]:[];
      })
    }))
    :STAGES.map(([key,label])=>({
      key,label,isDelivered:key==='entregue',items:tasks.filter(task=>task.status===key)
    }));
  const visible=columns.filter(column=>showEmpty||column.items.length>0||
    (byPerson?column.key==='unassigned':['a_fazer','em_andamento'].includes(column.key)));
  const overdue=tasks.filter(task=>task.late&&task.status!=='entregue').length;
  const unassigned=tasks.filter(task=>!task.assignee_id).length;

  function syncScroll(){
    const el=scrollArea.current;
    if(!el)return;
    setLeft(el.scrollLeft>5);
    setRight(el.scrollLeft+el.clientWidth<el.scrollWidth-5);
  }
  useEffect(()=>{
    syncScroll();
    const el=scrollArea.current;
    if(!el)return;
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(syncScroll):null;
    observer?.observe(el);
    return()=>observer?.disconnect();
  },[showEmpty,tasks.length,grouping]);

  function move(id:string,status:string){
    if(!canWrite||pending)return;
    const task=tasks.find(row=>row.id===id);
    if(!task||task.status===status||task.status==='entregue'||!STAGES.some(([key])=>key===status))return;
    setError(null);
    start(async()=>{
      try{
        const err=await moveTask(id,status);
        if(err)setError(err);
        router.refresh();
      }catch{
        setError('Não foi possível atualizar esta tarefa. Confira sua conexão e tente novamente.');
      }
    });
  }

  return <section aria-label="Quadro de tarefas" className="min-w-0 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
          {byPerson?<UsersRound className="h-4 w-4 text-muted" aria-hidden/>:<Columns3 className="h-4 w-4 text-muted" aria-hidden/>}
          {tasks.length} tarefas
        </span>
        {overdue>0&&<span className="inline-flex items-center gap-1 text-[11px] font-medium text-danger">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden/>{overdue} em atraso
        </span>}
        <span className="inline-flex items-center gap-1 text-[11px] text-muted">
          <UserRound className="h-3.5 w-3.5" aria-hidden/>{unassigned} sem responsável
        </span>
      </div>
      <div className="flex items-center gap-1 rounded-lg border border-line bg-subtle/50 p-1"
        role="group" aria-label="Agrupar tarefas por">
        <Link href={links.status} aria-current={!byPerson?'page':undefined}
          className={'inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-[11px] font-semibold '+(!byPerson?'bg-lime text-black shadow-sm':'text-muted hover:bg-surface hover:text-fg')}>
          <Layers3 className="h-3.5 w-3.5" aria-hidden/> Por etapa
        </Link>
        <Link href={links.person} aria-current={byPerson?'page':undefined}
          className={'inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-[11px] font-semibold '+(byPerson?'bg-lime text-black shadow-sm':'text-muted hover:bg-surface hover:text-fg')}>
          <UsersRound className="h-3.5 w-3.5" aria-hidden/> Por responsável
        </Link>
      </div>
    </div>
    {error&&<p role="alert" className="rounded-xl border border-danger/20 bg-danger/10 px-4 py-3 text-xs text-danger">{error}</p>}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-[11px] text-muted">
        {visible.length} colunas · {byPerson
          ?'Agrupado pelo responsável principal; outros participantes aparecem nos cards.'
          :'Arraste entre etapas ou use “Mover para outra etapa” em cada card.'}
      </p>
      <div className="flex items-center gap-1.5">
        <button type="button" aria-pressed={showEmpty} onClick={()=>setShowEmpty(value=>!value)}
          className="rounded-lg border border-line px-2.5 py-2 text-[11px] text-muted hover:bg-subtle hover:text-fg">
          {showEmpty?'Ocultar vazias':'Mostrar todas'}
        </button>
        <button type="button" aria-label="Colunas anteriores" disabled={!left}
          onClick={()=>scrollArea.current?.scrollBy({left:-310,behavior:'smooth'})}
          className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle disabled:opacity-30">
          <ChevronLeft className="h-4 w-4" aria-hidden/>
        </button>
        <button type="button" aria-label="Próximas colunas" disabled={!right}
          onClick={()=>scrollArea.current?.scrollBy({left:310,behavior:'smooth'})}
          className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle disabled:opacity-30">
          <ChevronRight className="h-4 w-4" aria-hidden/>
        </button>
      </div>
    </div>
    <div ref={scrollArea} onScroll={syncScroll} aria-label={byPerson?'Quadro por responsável':'Quadro por etapa'}
      className={'flex max-w-full gap-3 overflow-x-auto overscroll-x-contain pb-4 [scrollbar-width:thin] '+(pending?'opacity-60':'')}>
      {visible.map(column=>{
        const lateCount=column.items.filter(task=>task.late&&task.status!=='entregue').length;
        const droppable=canWrite&&!byPerson&&!pending;
        return <section key={column.key} aria-label={column.label}
          onDragOver={event=>{if(droppable){event.preventDefault();event.dataTransfer.dropEffect='move';setOver(column.key);}}}
          onDragLeave={()=>setOver(current=>current===column.key?null:current)}
          onDrop={event=>{
            if(!droppable)return;
            event.preventDefault();
            const id=event.dataTransfer.getData('text/plain');
            setOver(null);
            if(tasks.some(task=>task.id===id))move(id,column.key);
          }}
          className={'w-[282px] shrink-0 overflow-hidden rounded-2xl border transition-colors sm:w-[294px] '+
            (over===column.key?'border-lime bg-lime/10 ring-2 ring-lime/15':
             column.isDelivered?'border-line/60 bg-subtle/25 opacity-60 hover:opacity-100 focus-within:opacity-100':
             'border-line bg-subtle/40')}>
          <header className="flex items-center justify-between gap-3 border-b border-line/60 p-3">
            <div className="flex min-w-0 items-center gap-2">
              {byPerson&&<span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-surface text-[10px] font-bold text-muted">
                {column.person?initials(column.label):<UserRound className="h-4 w-4" aria-hidden/>}
              </span>}
              <div className="min-w-0">
                <h3 className="truncate text-[12px] font-semibold" title={column.label}>{column.label}</h3>
                {lateCount>0&&<p className="text-[10px] text-danger">{lateCount} em atraso</p>}
              </div>
            </div>
            <span className="rounded-lg bg-surface px-2 py-1 text-[11px] font-semibold tabular-nums text-muted">{column.items.length}</span>
          </header>
          <div className="max-h-[min(70vh,760px)] min-h-[108px] space-y-2 overflow-y-auto overscroll-contain p-2.5 [scrollbar-width:thin]">
            {column.items.map(task=><TaskCard key={task.id} task={task} grouping={grouping}
              pending={pending} canWrite={canWrite} onMove={move} metrics={metrics} people={people}/>)}
            {!column.items.length&&<p className="grid min-h-[100px] place-items-center rounded-xl border border-dashed border-line p-3 text-center text-[11px] text-muted">
              {byPerson?'Nenhuma tarefa para este responsável':'Nenhuma tarefa nesta etapa'}
            </p>}
          </div>
        </section>;
      })}
    </div>
  </section>;
}
