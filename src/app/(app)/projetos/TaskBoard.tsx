'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition, type PointerEvent as ReactPointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Columns3, Hand, GripVertical } from 'lucide-react';
import { taskCode } from '@/lib/projects/task-label';
import { moveTask } from './actions';
import { AREAS } from '@/lib/projects/board';

export interface KTask { id: string; title: string; task_number: number | null; status: string; priority: string; due_on: string | null; assignee: string | null; assignees: string[]; contacts: { name: string; role: string | null }[]; client: string | null; project: string | null; out_of_scope: boolean; late: boolean; starts_on: string | null; review_due_on: string | null; changes_due_on: string | null; area: string | null; origin: string; project_id: string; client_wait_days: number; checklistTotal:number; checklistDone:number; tags?:{id:string;name:string;color:string}[] }
const COLS = [['solicitada', 'Solicitadas'], ['aguardando_cliente', 'Aguardando cliente'], ['a_fazer', 'A fazer'], ['em_andamento', 'Em andamento'], ['produzido', 'Produzido'], ['enviado', 'Enviado ao cliente'], ['ajustes', 'Ajustes'], ['aprovado', 'Aprovado'], ['entregue', 'Entregue']] as const;
const PRI: Record<string, string> = { urgente: 'bg-danger', alta: 'bg-amber-500', media: 'bg-blue-500', baixa: 'bg-muted' };

export function TaskBoard({ tasks }: { tasks: KTask[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [showEmpty, setShowEmpty] = useState(false);
  const [tagFilter,setTagFilter]=useState('');
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(false);
  const scrollArea = useRef<HTMLDivElement>(null);
  const pan = useRef<{pointer:number;x:number;left:number; moved:boolean}|null>(null);
  const [panning,setPanning]=useState(false);
  const dragId=useRef<string|null>(null);
  const [dragging,setDragging]=useState<string|null>(null);
  const [height,setHeight]=useState(420);
  const edgeFrame=useRef(0);
  const edgeSpeed=useRef(0);

  const allTags=new Map<string,{id:string;name:string;color:string}>();
  for(const task of tasks)for(const tag of task.tags??[])allTags.set(tag.id,tag);
  const tagOptions=[...allTags.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  const shownTasks=tagFilter?tasks.filter(task=>(task.tags??[]).some(tag=>tag.id===tagFilter)):tasks;
  // Oculta etapas vazias sem retirar do fluxo: o seletor de cada card oferece todas.
  const visibleColumns = COLS.filter(([key])=>
    showEmpty || shownTasks.some(task=>task.status===key) || key==='a_fazer' || key==='em_andamento'
  );
  function syncScroll(){
    const el=scrollArea.current;
    if(!el)return;
    setLeft(el.scrollLeft>5);
    setRight(el.scrollLeft+el.clientWidth<el.scrollWidth-5);
  }
  useEffect(()=>{
    const el=scrollArea.current;
    if(!el)return;
    const measure=()=>{
      setHeight(Math.max(300,Math.floor(window.innerHeight-el.getBoundingClientRect().top-window.scrollY-(window.innerWidth>=1024?24:104))));
      syncScroll();
    };
    measure();
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null;
    observer?.observe(el);
    if(el.parentElement)observer?.observe(el.parentElement);
    window.addEventListener('resize',measure);
    return ()=>{observer?.disconnect();window.removeEventListener('resize',measure);cancelAnimationFrame(edgeFrame.current);};
  },[]);
  useEffect(()=>{syncScroll();},[showEmpty,tagFilter,visibleColumns.length,tasks.length,height]);

  function beginPan(e:ReactPointerEvent<HTMLDivElement>){
    const el=scrollArea.current;
    if(!el||e.pointerType!=='mouse'||e.button!==0||e.defaultPrevented||dragId.current||
      (e.target as Element).closest('article,a,button,input,select,textarea,summary,details'))return;
    if(e.clientY>=el.getBoundingClientRect().top+el.clientHeight)return;
    const target=e.target as HTMLElement;
    if(target.scrollHeight>target.clientHeight&&target.offsetWidth>target.clientWidth&&
      e.clientX>=target.getBoundingClientRect().left+target.clientLeft+target.clientWidth)return;
    pan.current={pointer:e.pointerId,x:e.clientX,left:el.scrollLeft,moved:false};
    el.setPointerCapture(e.pointerId);
  }
  function movePan(e:ReactPointerEvent<HTMLDivElement>){
    const el=scrollArea.current,p=pan.current;
    if(!el||!p||p.pointer!==e.pointerId)return;
    const dx=e.clientX-p.x;
    if(!p.moved&&Math.abs(dx)<4)return;
    p.moved=true;setPanning(true);e.preventDefault();el.scrollLeft=p.left-dx;
  }
  function endPan(){pan.current=null;setPanning(false);}
  function stopEdge(){edgeSpeed.current=0;cancelAnimationFrame(edgeFrame.current);edgeFrame.current=0;}
  function scrollEdge(x:number){
    const el=scrollArea.current;if(!el||!dragId.current)return;
    const r=el.getBoundingClientRect(), margin=65;
    edgeSpeed.current=x<r.left+margin?-Math.min(18,(r.left+margin-x)/4):x>r.right-margin?Math.min(18,(x-r.right+margin)/4):0;
    if(!edgeSpeed.current){stopEdge();return;}
    if(!edgeFrame.current){
      const tick=()=>{if(!dragId.current||!edgeSpeed.current){stopEdge();return;}el.scrollLeft+=edgeSpeed.current;edgeFrame.current=requestAnimationFrame(tick);};
      edgeFrame.current=requestAnimationFrame(tick);
    }
  }
  function endDrag(){stopEdge();dragId.current=null;setDragging(null);setOver(null);}
  function navigate(direction:number){
    const el=scrollArea.current;
    if(el)el.scrollBy({left:direction*Math.max(255,el.clientWidth*.7),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }

  function move(id: string, status: string) {
    const t = tasks.find((x) => x.id === id);
    if (pending || !t || t.status === status) return;
    setError(null);
    start(async () => {
      try { const err = await moveTask(id, status); if (err) setError(err); router.refresh(); }
      catch { setError('Não foi possível mover a tarefa. Tente novamente.'); }
    });
  }
  return (
    <div className="min-w-0">
      {error && <p role="alert" className="mb-3 rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs text-muted">
          <Columns3 className="h-4 w-4" aria-hidden/>
          {visibleColumns.length} etapas visíveis · {shownTasks.length} de {tasks.length} tarefas
        </p>
        <div className="flex flex-wrap items-center gap-2">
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
          <button type="button" onClick={()=>navigate(-1)}
            disabled={!left} aria-label="Colunas anteriores"
            className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle disabled:opacity-30">
            <ChevronLeft className="h-4 w-4"/>
          </button>
          <button type="button" onClick={()=>navigate(1)}
            disabled={!right} aria-label="Próximas colunas"
            className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle disabled:opacity-30">
            <ChevronRight className="h-4 w-4"/>
          </button>
        </div>
      </div>
      <p className="mb-2 flex items-center gap-1.5 text-xs text-muted"><Hand className="h-3.5 w-3.5 shrink-0" aria-hidden/>Arraste o fundo para navegar ou os cards para mudar de etapa.</p>
      <div ref={scrollArea} onScroll={syncScroll}
        aria-label="Quadro de tarefas por etapa" tabIndex={0}
        onPointerDown={beginPan} onPointerMove={movePan} onPointerUp={endPan} onPointerCancel={endPan} onLostPointerCapture={endPan}
        onDragOver={e=>scrollEdge(e.clientX)} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))stopEdge();}}
        style={{height}}
        className={`flex min-w-0 items-stretch gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain pb-2 select-none [scrollbar-width:thin] ${panning?'cursor-grabbing':'cursor-grab'} ${pending?'opacity-70':''}`}>

        {visibleColumns.map(([key, label]) => {
          const items = shownTasks.filter((t) => t.status === key);
          return (
            <section key={key} aria-label={label} onDragOver={(e) => { if(!dragId.current||pending)return; e.preventDefault();e.dataTransfer.dropEffect='move';setOver(key); }} onDragLeave={(e) => {if(!e.currentTarget.contains(e.relatedTarget as Node|null))setOver(v=>v===key?null:v);}}
              onDrop={(e) => {if(!dragId.current)return;e.preventDefault();const id=dragId.current;endDrag();move(id,key);}}
              className={`flex w-[255px] min-h-0 shrink-0 flex-col rounded-xl border p-2 transition-opacity sm:w-[270px] ${over === key ? 'border-lime bg-lime/10 ring-2 ring-lime/20' : key==='entregue' ? 'border-line/60 bg-subtle/25 opacity-60 hover:opacity-100 focus-within:opacity-100' : 'border-line bg-subtle/50'}`}>
              <header className="mb-2 flex shrink-0 items-baseline justify-between border-b border-line px-1.5 py-1.5"><h3 className="text-sm font-semibold">{label}</h3><span className="text-xs text-muted">{items.length}</span></header>
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-y-contain pr-0.5 [scrollbar-width:thin]">
                {items.map((t) => (
                  <article key={t.id} data-task-card data-task-id={t.id} data-task-title={t.title} draggable={!pending}
                    onPointerDown={e=>{delete e.currentTarget.dataset.taskDrag;}}
                    onDragStart={e=>{if(pending){e.preventDefault();return;}dragId.current=t.id;e.currentTarget.dataset.taskDrag='1';setDragging(t.id);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',t.id);}}
                    onDragEnd={endDrag}
                    className={`group relative cursor-grab rounded-lg border border-line bg-surface p-3 transition hover:border-lime/50 hover:shadow-sm active:cursor-grabbing ${dragging===t.id?'opacity-40':''}`}>
                    <div className="flex items-start gap-2">
                      <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden/>
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${PRI[t.priority]}`} title={`Prioridade ${t.priority}`} />
                      <Link href={`/projetos/tarefas/${t.id}`} scroll={false} draggable={false} onDragStart={e=>e.preventDefault()}
                        aria-label={'Abrir detalhes da tarefa '+t.title}
                        className="min-w-0 flex-1 break-words text-sm font-medium group-hover:text-lime hover:underline">
                        {taskCode(t.task_number)&&<span className="mr-1.5 font-mono text-[11px] text-muted">{taskCode(t.task_number)}</span>}{t.title}
                      </Link>
                    </div>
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
                    {t.contacts.length > 0 && <div className="mt-2 text-xs text-muted" title="Contatos do cliente">Cliente: {t.contacts.map((c) => c.name.split(' ')[0]).join(', ')}</div>}
                    {t.out_of_scope && <div className="mt-2 rounded-md bg-amber-500/15 px-2 py-1 text-[11px] text-warn">Fora do escopo contratado</div>}
                    <label className="sr-only" htmlFor={`mv-${t.id}`}>Mover {t.title}</label>
                    <select id={`mv-${t.id}`} disabled={pending} onDragStart={e=>e.preventDefault()} value={t.status} onChange={(e) => move(t.id, e.target.value)} className="relative z-10 mt-2 w-full rounded-lg border border-line bg-surface px-2 py-1 text-xs">{COLS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                  </article>))}
                {!items.length && <p className="px-1.5 py-6 text-center text-xs text-muted">—</p>}
              </div>
            </section>);
        })}
      </div>
    </div>
  );
}
