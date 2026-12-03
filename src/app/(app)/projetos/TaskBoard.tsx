'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { ChevronLeft, ChevronRight, Columns3, X, ExternalLink } from 'lucide-react';
import { taskCode } from '@/lib/projects/task-label';
import { moveTask } from './actions';
import { AREAS } from '@/lib/projects/board';

export interface KTask { id: string; title: string; task_number: number | null; status: string; priority: string; due_on: string | null; assignee: string | null; assignees: string[]; contacts: { name: string; role: string | null }[]; client: string | null; project: string | null; out_of_scope: boolean; late: boolean; starts_on: string | null; review_due_on: string | null; changes_due_on: string | null; area: string | null; origin: string; project_id: string; client_wait_days: number; checklistTotal:number; checklistDone:number }
const COLS = [['solicitada', 'Solicitadas'], ['aguardando_cliente', 'Aguardando cliente'], ['a_fazer', 'A fazer'], ['em_andamento', 'Em andamento'], ['produzido', 'Produzido'], ['enviado', 'Enviado ao cliente'], ['ajustes', 'Ajustes'], ['aprovado', 'Aprovado'], ['entregue', 'Entregue']] as const;
const PRI: Record<string, string> = { urgente: 'bg-danger', alta: 'bg-amber-500', media: 'bg-blue-500', baixa: 'bg-muted' };

export function TaskBoard({ tasks }: { tasks: KTask[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [openTask, setOpenTask] = useState<KTask | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!openTask) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpenTask(null); return; }
      if (event.key !== 'Tab') return;
      const dialog=dialogRef.current;
      if(!dialog)return;
      const focusable=Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],iframe,[tabindex]:not([tabindex="-1"])')).filter(el=>el.getClientRects().length>0);
      if(!focusable.length)return;
      const first=focusable[0],last=focusable[focusable.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    };
    window.addEventListener('keydown', key);
    closeRef.current?.focus();
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', key); openerRef.current?.focus(); router.refresh(); };
  }, [Boolean(openTask), router]);
  const openDetails = (task: KTask, element: HTMLButtonElement) => { openerRef.current = element; setOpenTask(task); };
  // Navegação contextual entre cards sem fechar o Kanban.
  const currentIndex = openTask ? tasks.findIndex(task => task.id === openTask.id) : -1;
  const previousTask = currentIndex > 0 ? tasks[currentIndex - 1] : null;
  const nextTask = currentIndex >= 0 && currentIndex < tasks.length - 1 ? tasks[currentIndex + 1] : null;
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [showEmpty, setShowEmpty] = useState(false);
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(false);
  const scrollArea = useRef<HTMLDivElement>(null);

  // Oculta etapas vazias sem retirar do fluxo: o seletor de cada card oferece todas.
  const visibleColumns = COLS.filter(([key])=>
    showEmpty || tasks.some(task=>task.status===key) || key==='a_fazer' || key==='em_andamento'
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
  },[showEmpty,tasks.length]);

  function move(id: string, status: string) {
    const t = tasks.find((x) => x.id === id);
    if (!t || t.status === status) return;
    setError(null);
    start(async () => { const err = await moveTask(id, status); if (err) setError(err); router.refresh(); });
  }
  return (
    <div>
      {error && <p role="alert" className="mb-3 rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs text-muted">
          <Columns3 className="h-4 w-4" aria-hidden/>
          {visibleColumns.length} etapas visíveis · {tasks.length} tarefas
        </p>
        <div className="flex items-center gap-2">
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
          const items = tasks.filter((t) => t.status === key);
          return (
            <section key={key} aria-label={label} onDragOver={(e) => { e.preventDefault(); setOver(key); }} onDragLeave={() => setOver(null)}
              onDrop={(e) => { e.preventDefault(); setOver(null); move(e.dataTransfer.getData('text/plain'), key); }}
              className={`w-[255px] shrink-0 rounded-2xl border p-3 transition-opacity sm:w-[270px] ${over === key ? 'border-lime bg-lime/10 ring-2 ring-lime/20' : key==='entregue' ? 'border-line/60 bg-subtle/25 opacity-60 hover:opacity-100 focus-within:opacity-100' : 'border-line bg-subtle/50'}`}>
              <header className="mb-3 flex items-baseline justify-between px-1.5"><h3 className="text-sm font-semibold">{label}</h3><span className="text-xs text-muted">{items.length}</span></header>
              <div className="max-h-[min(67vh,680px)] min-h-[90px] space-y-2.5 overflow-y-auto overscroll-contain pr-0.5 [scrollbar-width:thin]">
                {items.map((t) => (
                  <article key={t.id} draggable={!pending} onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)} className="cursor-grab rounded-xl border border-line bg-surface p-3.5 transition-shadow hover:shadow-sm active:cursor-grabbing">
                    <div className="flex items-start gap-2"><span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${PRI[t.priority]}`} title={`Prioridade ${t.priority}`} /><button type="button" onClick={(event) => openDetails(t, event.currentTarget)} aria-haspopup="dialog" className="text-left text-sm font-medium hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime">{taskCode(t.task_number)&&<span className="mr-1.5 font-mono text-[11px] text-muted">{taskCode(t.task_number)}</span>}{t.title}</button></div>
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
                    {(t.area || t.origin === 'cliente') && <div className="mt-2 flex flex-wrap gap-1">{t.area && <span className="badge">{AREAS[t.area]}</span>}{t.origin === 'cliente' && <span className="badge bg-lime/40">Pedido do cliente</span>}</div>}
                    {t.contacts.length > 0 && <div className="mt-2 text-xs text-muted" title="Contatos do cliente">Cliente: {t.contacts.map((c) => c.name.split(' ')[0]).join(', ')}</div>}
                    {t.out_of_scope && <div className="mt-2 rounded-md bg-amber-500/15 px-2 py-1 text-[11px] text-warn">Fora do escopo contratado</div>}
                    <label className="sr-only" htmlFor={`mv-${t.id}`}>Mover {t.title}</label>
                    <select id={`mv-${t.id}`} value={t.status} onChange={(e) => move(t.id, e.target.value)} className="mt-2 w-full rounded-lg border border-line bg-surface px-2 py-1 text-xs">{COLS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                  </article>))}
                {!items.length && <p className="px-1.5 py-6 text-center text-xs text-muted">—</p>}
              </div>
            </section>);
        })}
      </div>
      {openTask && <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-5" role="dialog" aria-modal="true" aria-label={'Tarefa: '+openTask.title}>
        <button type="button" tabIndex={-1} aria-label="Fechar detalhes" onClick={()=>setOpenTask(null)} className="absolute inset-0 cursor-default bg-black/70 backdrop-blur-[5px]"/>
        <div ref={dialogRef} className="relative flex h-[100dvh] w-full max-w-[1200px] flex-col overflow-hidden border border-line bg-bg shadow-2xl sm:h-[94dvh] sm:rounded-2xl" overflow-hidden rounded-2xl border border-line bg-bg shadow-2xl">
          <header className="flex min-h-14 items-center justify-between gap-3 border-b border-line bg-surface px-4">
            <div className="min-w-0"><span className="mr-2 font-mono text-xs text-muted">{taskCode(openTask.task_number)}</span><span className="truncate text-sm font-semibold">{openTask.title}</span></div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden text-[11px] tabular-nums text-muted sm:inline" aria-live="polite">{currentIndex+1} de {tasks.length}</span>
              <button type="button" disabled={!previousTask} onClick={()=>previousTask&&setOpenTask(previousTask)} aria-label="Tarefa anterior" title="Tarefa anterior" className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-35"><ChevronLeft className="h-4 w-4"/></button>
              <button type="button" disabled={!nextTask} onClick={()=>nextTask&&setOpenTask(nextTask)} aria-label="Próxima tarefa" title="Próxima tarefa" className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-35"><ChevronRight className="h-4 w-4"/></button>
              <a href={'/projetos/tarefas/'+openTask.id} target="_blank" rel="noopener noreferrer" title="Abrir tarefa em nova guia" aria-label="Abrir em nova guia" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-subtle"><ExternalLink className="h-4 w-4"/></a>
              <button ref={closeRef} type="button" onClick={()=>setOpenTask(null)} aria-label="Fechar tarefa" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime"><X className="h-5 w-5"/></button>
            </div>
          </header>
          <iframe key={openTask.id} title={'Detalhes de '+openTask.title} src={'/projetos/tarefas/'+openTask.id+'?taskOverlay=1'} className="min-h-0 w-full flex-1 border-0 bg-bg" />
        </div>
      </div>}
    </div>
  );
}
