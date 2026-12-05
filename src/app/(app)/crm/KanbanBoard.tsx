'use client';
import { FormOriginTag, type FormOrigin } from '@/components/FormOriginTag';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition, useRef, useEffect, type PointerEvent as ReactPointerEvent } from 'react';
import { GripVertical, ChevronLeft, ChevronRight, Hand } from 'lucide-react';
import { moveLead } from './actions';
import {leadModalHref,type LeadModalFilters} from '@/lib/leads/modal-navigation';

export interface KLead { id: string; name: string; company: string | null; potential_value: number; owner: string | null; stage_id: string; daysSinceContact: number; stale: boolean; origin?: FormOrigin | null; channel?: string | null; service?:string|null; nextAction?:string|null; nextActionAt?:string|null; questionnaire?:{points:number;label:string;priority:boolean}|null }
export interface KStage { id: string; name: string; kind: 'open' | 'won' | 'lost' }

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

export function KanbanBoard({ stages, leads, modalFilters }: { stages: KStage[]; leads: KLead[];modalFilters?:LeadModalFilters }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const boardRef=useRef<HTMLDivElement>(null);
  const pan=useRef<{pointer:number;x:number;left:number;moved:boolean}|null>(null);
  const [panning,setPanning]=useState(false);
  const [bounds,setBounds]=useState({left:false,right:false});
  const edgeFrame=useRef(0);
  const edgeSpeed=useRef(0);
  const [height,setHeight]=useState(420);
  const updateBounds=()=>{const el=boardRef.current;if(el)setBounds({left:el.scrollLeft>2,right:el.scrollLeft+el.clientWidth<el.scrollWidth-2});};
  useEffect(()=>{
    const el=boardRef.current;if(!el)return;
    const measure=()=>{setHeight(Math.max(300,Math.floor(window.innerHeight-el.getBoundingClientRect().top-window.scrollY-(window.innerWidth>=1024?24:104))));updateBounds();};
    measure();const ro=new ResizeObserver(measure);
    const workspace=el.closest('.crm-workspace');if(workspace)ro.observe(workspace);
    ro.observe(el);window.addEventListener('resize',measure);
    return()=>{ro.disconnect();window.removeEventListener('resize',measure);cancelAnimationFrame(edgeFrame.current);};
  },[]);
  useEffect(()=>{updateBounds();},[stages.length,leads.length,height]);
  function beginPan(e:ReactPointerEvent<HTMLDivElement>){
    const el=boardRef.current;
    if(!el||e.pointerType!=='mouse'||e.button!==0||e.defaultPrevented||dragId.current||(e.target as Element).closest('article,a,button,input,select,textarea,summary,details'))return;
    // A barra nativa continua utilizável: não capturar o ponteiro no trilho.
    if(e.clientY>=el.getBoundingClientRect().top+el.clientHeight)return;
    const target=e.target as HTMLElement;
    if(target.scrollHeight>target.clientHeight&&target.offsetWidth>target.clientWidth&&e.clientX>=target.getBoundingClientRect().left+target.clientLeft+target.clientWidth)return;
    pan.current={pointer:e.pointerId,x:e.clientX,left:el.scrollLeft,moved:false};
    el.setPointerCapture(e.pointerId);
  }
  function movePan(e:ReactPointerEvent<HTMLDivElement>){
    const el=boardRef.current,p=pan.current;if(!el||!p||p.pointer!==e.pointerId)return;
    const dx=e.clientX-p.x;if(!p.moved&&Math.abs(dx)<4)return;
    p.moved=true;setPanning(true);e.preventDefault();el.scrollLeft=p.left-dx;
  }
  function endPan(){pan.current=null;setPanning(false);}
  function stopEdge(){edgeSpeed.current=0;cancelAnimationFrame(edgeFrame.current);edgeFrame.current=0;}
  function scrollEdge(x:number){const el=boardRef.current;if(!el||!dragId.current)return;const r=el.getBoundingClientRect();const margin=65;edgeSpeed.current=x<r.left+margin?-Math.min(18,(r.left+margin-x)/4):x>r.right-margin?Math.min(18,(x-r.right+margin)/4):0;
   if(!edgeSpeed.current){stopEdge();return;}
   if(!edgeFrame.current){const tick=()=>{if(!edgeSpeed.current||!dragId.current){stopEdge();return;}el.scrollLeft+=edgeSpeed.current;edgeFrame.current=requestAnimationFrame(tick);};edgeFrame.current=requestAnimationFrame(tick);}
  }
  function navigate(direction:number){const el=boardRef.current;if(el)el.scrollBy({left:direction*Math.max(240,el.clientWidth*.7),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
  const [dragging,setDragging]=useState<string|null>(null);
  const dragId=useRef<string|null>(null);
  const suppressClick=useRef(false);
  const [optimistic,setOptimistic]=useState<{id:string;stageId:string}|null>(null);
  const visible=optimistic?leads.map(l=>l.id===optimistic.id?{...l,stage_id:optimistic.stageId}:l):leads;
  function endDrag(){stopEdge();dragId.current=null;setDragging(null);setOver(null);}
  function move(leadId: string, stage: KStage) {
    const lead = leads.find((l) => l.id === leadId);
    if (pending || !lead || lead.stage_id === stage.id) return;
    let reason: string | undefined;
    if (stage.kind === 'lost') {
      const r = window.prompt('Motivo da perda (obrigatório):');
      if (!r?.trim()) return;
      reason = r;
    }
    setError(null);setOptimistic({id:leadId,stageId:stage.id});
    start(async () => {
      try{const err = await moveLead(leadId, stage.id, reason);
        if (err) setError(err);
        router.refresh();
      }catch{setError('Não foi possível mover o lead. Tente novamente.');}
      finally{setOptimistic(null);}
    });
  }

  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-2"><p className="flex min-w-0 items-center gap-1.5 text-xs text-muted"><Hand className="h-3.5 w-3.5 shrink-0"/><span>Arraste o fundo do quadro para navegar · Arraste os cards para mover leads</span></p><div className="flex shrink-0 gap-1"><button type="button" className="btn btn-sm !px-2" aria-label="Colunas anteriores" disabled={!bounds.left} onClick={()=>navigate(-1)}><ChevronLeft className="h-4 w-4"/></button><button type="button" className="btn btn-sm !px-2" aria-label="Próximas colunas" disabled={!bounds.right} onClick={()=>navigate(1)}><ChevronRight className="h-4 w-4"/></button></div></div>
      {error && <p role="alert" className="mb-3 rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      <div ref={boardRef} aria-label="Quadro de leads com navegação horizontal" tabIndex={0} onPointerDown={beginPan} onPointerMove={movePan} onPointerUp={endPan} onPointerCancel={endPan} onLostPointerCapture={endPan} onScroll={updateBounds} onDragOver={e=>scrollEdge(e.clientX)} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))stopEdge();}} style={{height}} className={`flex min-w-0 items-stretch gap-2 overflow-x-auto overflow-y-hidden pb-2 select-none ${panning?'cursor-grabbing':'cursor-grab'} ${pending ? 'opacity-70' : ''}`} >
        {stages.map((s) => {
          const items = visible.filter((l) => l.stage_id === s.id);
          const total = items.reduce((a, l) => a + Number(l.potential_value), 0);
          return (
            <section key={s.id} aria-label={s.name}
              onDragOver={(e) => { if(!dragId.current||pending)return; e.preventDefault(); e.dataTransfer.dropEffect='move'; setOver(s.id); }} onDragLeave={(e) => { if(!e.currentTarget.contains(e.relatedTarget as Node|null))setOver(v=>v===s.id?null:v); }}
              onDrop={(e) => { if(!dragId.current)return; e.preventDefault(); const id=dragId.current;endDrag();move(id,s); }}
              className={`flex w-[258px] min-h-0 shrink-0 flex-col rounded-xl border bg-subtle/50 p-2 ${over === s.id ? 'border-lime bg-lime/10' : 'border-line'}`}>
              <header className="mb-2 flex shrink-0 items-baseline justify-between gap-2 px-1.5 py-1.5 border-b border-line">
                <h3 className="min-w-0 truncate text-xs font-semibold" title={s.name}>{s.name}</h3>
                <span className="shrink-0 text-[11px] text-muted">{items.length}{total>0?' · '+brl(total):''}</span>
              </header>
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-y-contain pr-0.5 [scrollbar-width:thin]">
                {items.map((l) => (
                  <article key={l.id} draggable={!pending}
                    onPointerDown={()=>{suppressClick.current=false;}}
                    onDragStart={(e)=>{if(pending){e.preventDefault();return;}dragId.current=l.id;suppressClick.current=true;setDragging(l.id);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',l.id);}}
                    onDragEnd={endDrag}
                    onClick={(e)=>{if(suppressClick.current||e.defaultPrevented||(e.target as HTMLElement).closest('a,button,details,input,select,textarea'))return;router.push(modalFilters?leadModalHref(l.id,modalFilters):'/crm/'+l.id,{scroll:false});}}
                    className={'group relative cursor-grab select-none rounded-lg border border-line bg-surface p-2.5 transition hover:border-lime/50 hover:shadow-sm active:cursor-grabbing '+(dragging===l.id?'opacity-40':'')}>
                    <div className="flex items-start gap-2">
                      <GripVertical aria-hidden className="h-4 w-4 shrink-0 text-muted"/>
                      <Link draggable={false} onDragStart={e=>e.preventDefault()} onClick={e=>{if(suppressClick.current&&e.detail!==0)e.preventDefault();}} href={modalFilters?leadModalHref(l.id,modalFilters):'/crm/'+l.id} scroll={false}
                        title={l.name} className="min-w-0 flex-1 line-clamp-2 text-[13px] leading-snug font-semibold group-hover:text-lime hover:underline">{l.name}</Link>
                    </div>{(l.service||l.origin||l.channel)&&<div className="mt-1.5 space-y-1">{l.service&&<p className="truncate text-xs font-medium" title={l.service}>{l.service}</p>}{l.origin&&<FormOriginTag origin={l.origin}/>} {l.channel&&<p className="text-[10px] text-muted">{l.channel}</p>}</div>}
                    {l.questionnaire&&<div className={'mt-2 rounded-md px-2 py-1 text-[11px] font-medium '+(l.questionnaire.priority?'bg-lime/15 text-ok':'bg-subtle text-muted')}>Questionário · {l.questionnaire.points}/100 · {l.questionnaire.label}</div>}
                    
                    {l.company&&l.company.trim().toLowerCase()!==l.name.trim().toLowerCase()&&<div className="ml-6 mt-0.5 truncate text-xs text-muted" title={l.company}>{l.company}</div>}
                    
                    {s.kind==='open'&&<div className="mt-2 rounded-md border border-line px-2 py-1.5 text-[11px]"><span className="block text-[10px] text-muted">Próxima ação</span><span className="line-clamp-2">{l.nextAction||'Definir próximo passo'}</span>{l.nextActionAt&&<span className="block text-[10px] text-muted">{new Date(l.nextActionAt).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})}</span>}</div>}
                    {l.stale && s.kind === 'open' && <div className="mt-2 rounded-md bg-amber-500/15 px-2 py-1 text-[11px] text-warn">Sem contato há {l.daysSinceContact} dias</div>}
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px]"><div className="min-w-0 truncate text-muted" title={l.owner??'Sem responsável'}>{Number(l.potential_value)>0&&<b className="mr-2 text-fg">{brl(Number(l.potential_value))}</b>}{l.owner??'Sem resp.'}</div><details className="relative text-xs" onClick={e=>e.stopPropagation()} onDragStart={e=>e.preventDefault()}><summary className="cursor-pointer text-muted">Mover</summary><div className="mt-2 grid gap-1">{stages.filter(x => x.id !== s.id).map(x => <button key={x.id} type="button" disabled={pending} onClick={e => { e.currentTarget.closest('details')?.removeAttribute('open'); move(l.id, x); }} className="rounded-md border border-line px-2 py-1 text-left hover:bg-subtle">{x.name}</button>)}</div></details></div>
                  </article>
                ))}
                {!items.length && <p className="px-1.5 py-6 text-center text-xs text-muted">Arraste um lead para cá</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
