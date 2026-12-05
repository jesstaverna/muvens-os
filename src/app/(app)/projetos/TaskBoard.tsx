'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { ChevronLeft, ChevronRight, Columns3 } from 'lucide-react';
import { taskCode } from '@/lib/projects/task-label';
import { moveTask } from './actions';
import {TaskStopwatch} from './TaskStopwatch';
import { AREAS } from '@/lib/projects/board';
import {PRODUCTION_COLUMNS as COLS,columnFor,productionFunction,columnLabel} from '@/lib/projects/production-board';

export interface KTask { id: string; title: string; task_number: number | null; status: string; priority: string; due_on: string | null; assignee: string | null; assignees: string[]; contacts: { name: string; role: string | null }[]; client: string | null; project: string | null; out_of_scope: boolean; late: boolean; starts_on: string | null; review_due_on: string | null; changes_due_on: string | null; area: string | null; origin: string; project_id: string; client_wait_days: number; checklistTotal:number; checklistDone:number; tags?:{id:string;name:string;color:string}[]; productionLinks?:{doc?:string;af?:string}; loggedMinutes?:number; category?:string|null; productionStage?:string|null }
const PRI: Record<string, string> = { urgente: 'bg-danger', alta: 'bg-amber-500', media: 'bg-blue-500', baixa: 'bg-muted' };

export function TaskBoard({ tasks, canWrite=false, productionReady=true }: { tasks: KTask[]; canWrite?:boolean; productionReady?:boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [showEmpty, setShowEmpty] = useState(false);
  const [tagFilter,setTagFilter]=useState('');
  const [functionFilter,setFunctionFilter]=useState('');
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(false);
  const scrollArea = useRef<HTMLDivElement>(null);

  const allTags=new Map<string,{id:string;name:string;color:string}>();
  for(const task of tasks)for(const tag of task.tags??[])allTags.set(tag.id,tag);
  const tagOptions=[...allTags.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  const shownTasks=tasks.filter(task=>(!tagFilter||(task.tags??[]).some(tag=>tag.id===tagFilter))&&(!functionFilter||productionFunction(task)===functionFilter));
  // Oculta etapas vazias sem retirar do fluxo: o seletor de cada card oferece todas.
  const visibleColumns = COLS.filter(([key])=>
    showEmpty || shownTasks.some(task=>columnFor(task)===key) || ['solicitada','analise','a_fazer','pc','design','web','trafego','produzido','enviado'].includes(key)
  );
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
    return ()=>observer?.disconnect();
  },[showEmpty,tasks.length,tagFilter,functionFilter]);

  function move(id: string, status: string) {
    const t = tasks.find((x) => x.id === id);
    if (!canWrite || !t || columnFor(t) === status) return;
    if(!productionReady){setError('A atualização de produção ainda precisa ser aplicada no banco.');return;}
    setError(null);
    start(async () => { const err = await moveTask(id, status); if (err) setError(err); router.refresh(); });
  }
  return (
    <div>
      {error && <p role="alert" className="mb-3 rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs text-muted">
          <Columns3 className="h-4 w-4" aria-hidden/>
          {visibleColumns.length} etapas visíveis · {shownTasks.length} de {tasks.length} tarefas
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Filtrar por função" value={functionFilter} onChange={e=>setFunctionFilter(e.target.value)} className="rounded-lg border border-line bg-surface px-2 py-2 text-xs"><option value="">Todas as funções</option>{['pc','design','web','trafego','outra_producao'].map(key=><option key={key} value={key}>{columnLabel(key)}</option>)}</select>
          {tagOptions.length>0&&<label className="flex items-center gap-2 text-[11px] text-muted">
            <span>Tag</span>
            <select aria-label="Filtrar tarefas por tag" value={tagFilter} onChange={e=>setTagFilter(e.target.value)}
              className="rounded-lg border border-line bg-surface px-2 py-2 text-xs text-fg">
              <option value="">Todas as tags</option>
              {tagOptions.map(tag=><option key={tag.id} value={tag.id}>{tag.name}</option>)}
            </select>
          </label>}
          <button type="button" onClick={()=>setShowEmpty(value=>!value)}
            aria-pressed={showEmpty} className="rounded-lg border border-line px-3 py-2 text-[11px] font-semibold text-muted hover:bg-subtle hover:text-fg">
            {showEmpty?'Ocultar etapas vazias':'Mostrar todas as etapas'}
          </button>
          <button type="button" onClick={()=>scrollArea.current?.scrollBy({left:-285,behavior:'smooth'})}
            disabled={!left} aria-label="Colunas anteriores"
            className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle disabled:opacity-30">
            <ChevronLeft className="h-4 w-4"/>
          </button>
          <button type="button" onClick={()=>scrollArea.current?.scrollBy({left:285,behavior:'smooth'})}
            disabled={!right} aria-label="Próximas colunas"
            className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle disabled:opacity-30">
            <ChevronRight className="h-4 w-4"/>
          </button>
        </div>
      </div>
      <div ref={scrollArea} onScroll={syncScroll}
        aria-label="Quadro de tarefas por etapa"
        className={`flex gap-3 overflow-x-auto overscroll-x-contain pb-3 [scrollbar-width:thin] ${pending ? 'opacity-70' : ''}`}>

        {visibleColumns.map(([key, label]) => {
          const items = shownTasks.filter((t) => columnFor(t) === key);
          return (
            <section key={key} aria-label={label} onDragOver={(e) => { e.preventDefault(); setOver(key); }} onDragLeave={() => setOver(null)}
              onDrop={(e) => { e.preventDefault(); setOver(null); move(e.dataTransfer.getData('text/plain'), key); }}
              className={`w-[255px] shrink-0 rounded-2xl border p-3 transition-opacity sm:w-[270px] ${over === key ? 'border-lime bg-lime/10 ring-2 ring-lime/20' : key==='entregue' ? 'border-line/60 bg-subtle/25 opacity-60 hover:opacity-100 focus-within:opacity-100' : 'border-line bg-subtle/50'}`}>
              <header className="mb-3 flex items-baseline justify-between px-1.5"><h3 className="text-sm font-semibold">{label}</h3><span className="text-xs text-muted">{items.length}</span></header>
              <div className="max-h-[min(67vh,680px)] min-h-[90px] space-y-2.5 overflow-y-auto overscroll-contain pr-0.5 [scrollbar-width:thin]">
                {items.map((t) => (
                  <article key={t.id} data-task-card data-task-id={t.id} data-task-title={t.title} draggable={canWrite&&productionReady&&!pending} onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)} className="group relative cursor-grab rounded-xl border border-line bg-surface p-3.5 transition hover:border-lime/50 hover:shadow-sm active:cursor-grabbing">
                    <Link href={`/projetos/tarefas/${t.id}`} scroll={false} draggable={false}
                      aria-label={'Abrir detalhes da tarefa '+t.title}
                      className="absolute inset-0 z-0 rounded-xl outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime">
                      <span className="sr-only">Abrir detalhes</span>
                    </Link>
                    <div className="flex items-start gap-2"><span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${PRI[t.priority]}`} title={`Prioridade ${t.priority}`} /><span className="text-sm font-medium group-hover:text-lime">{taskCode(t.task_number)&&<span className="mr-1.5 font-mono text-[11px] text-muted">{taskCode(t.task_number)}</span>}{t.title}</span></div>
                    <div className="mt-1 text-xs text-muted">{t.client}{t.project ? ` · ${t.project}` : ''}</div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                      <span className={t.late ? 'font-medium text-danger' : 'text-muted'}>{t.due_on ? t.due_on.split('-').reverse().slice(0, 2).join('/') : 'Sem prazo'}{t.late ? ' · atrasada' : ''}</span>
                      <div className="flex shrink-0 -space-x-1.5" aria-label={'Responsáveis: '+([...new Set([...(t.assignee ? [t.assignee] : []), ...t.assignees])].join(', ')||'Não atribuída')}>
                        {[...new Set([...(t.assignee ? [t.assignee] : []), ...t.assignees])].slice(0,3).map((name,i)=><span key={name} title={name} className="grid h-7 w-7 place-items-center rounded-full border-2 border-surface bg-subtle text-[10px] font-bold text-fg">{name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</span>)}
                        {([t.assignee,...t.assignees].filter(Boolean).length>3)&&<span title="Outros responsáveis" className="grid h-7 w-7 place-items-center rounded-full border-2 border-surface bg-lime/20 text-[10px] font-bold">+{[...new Set([...(t.assignee?[t.assignee]:[]),...t.assignees])].length-3}</span>}
                        {!t.assignee&&!t.assignees.length&&<span className="text-[10px] text-muted">Sem resp.</span>}
                      </div>
                    </div>
                    {t.checklistTotal>0&&<div className="mt-2.5" aria-label={t.checklistDone+' de '+t.checklistTotal+' etapas concluídas'}>
                      <div className="mb-1 flex justify-between text-[10px] text-muted"><span>Etapas</span><span className="tabular-nums">{t.checklistDone}/{t.checklistTotal}</span></div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-subtle"><div className="h-full rounded-full bg-lime transition-[width]" style={{width:(t.checklistDone/t.checklistTotal*100)+'%'}} /></div>
                    </div>}
                    {!!t.tags?.length&&<div className="mt-2 flex flex-wrap gap-1" aria-label="Tags da tarefa">
                      {t.tags.slice(0,3).map(tag=><span key={tag.id}
                        className="inline-flex items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-semibold"
                        style={{borderColor:tag.color+'66',backgroundColor:tag.color+'22'}}>
                        <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{backgroundColor:tag.color}}/>
                        {tag.name}
                      </span>)}
                      {t.tags.length>3&&<span className="rounded-md bg-subtle px-1.5 py-1 text-[10px] text-muted">+{t.tags.length-3}</span>}
                    </div>}
                    {(t.area || t.origin === 'cliente') && <div className="mt-2 flex flex-wrap gap-1">{t.area && <span className="badge">{AREAS[t.area]}</span>}{t.origin === 'cliente' && <span className="badge bg-lime/40">Pedido do cliente</span>}</div>}
                    {(t.productionLinks?.doc||t.productionLinks?.af)&&<div className="relative z-10 mt-2 flex gap-2" aria-label="Links de produção">
                      {t.productionLinks.doc&&<a href={t.productionLinks.doc} onClick={e=>e.stopPropagation()} target="_blank" rel="noopener noreferrer" draggable={false} className="rounded-md border border-line px-2 py-1 text-xs font-semibold hover:border-lime">DOC ↗</a>}
                      {t.productionLinks.af&&<a href={t.productionLinks.af} onClick={e=>e.stopPropagation()} target="_blank" rel="noopener noreferrer" draggable={false} className="rounded-md border border-line px-2 py-1 text-xs font-semibold hover:border-lime">AF ↗</a>}
                    </div>}
                    {t.contacts.length > 0 && <div className="mt-2 text-xs text-muted" title="Contatos do cliente">Cliente: {t.contacts.map((c) => c.name.split(' ')[0]).join(', ')}</div>}
                    {t.out_of_scope && <div className="mt-2 rounded-md bg-amber-500/15 px-2 py-1 text-[11px] text-warn">Fora do escopo contratado</div>}
                    <TaskStopwatch taskId={t.id} loggedMinutes={t.loggedMinutes??0} canEdit={canWrite&&!['entregue','cancelada'].includes(t.status)} compact/>
                    <label className="sr-only" htmlFor={`mv-${t.id}`}>Mover {t.title}</label>
                    <select id={`mv-${t.id}`} value={columnFor(t)} disabled={!canWrite||!productionReady||pending} onChange={(e) => move(t.id, e.target.value)} className="relative z-10 mt-2 w-full rounded-lg border border-line bg-surface px-2 py-1 text-xs">{COLS.filter(([k])=>t.origin==='cliente'||!['solicitada','analise'].includes(k)).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                  </article>))}
                {!items.length && <p className="px-1.5 py-6 text-center text-xs text-muted">—</p>}
              </div>
            </section>);
        })}
      </div>
    </div>
  );
}
