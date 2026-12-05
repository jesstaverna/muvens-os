'use client';
import {useState,useTransition,useRef} from 'react';
import {useRouter} from 'next/navigation';
import {ExternalLink,GripVertical,ChevronLeft,ChevronRight} from 'lucide-react';
import {STAGES,normalizeLinkedIn,type LiLead,type Stage} from '@/lib/linkedin';
import {moveLinkedInLead} from './actions';
export function ProfileLink({url}:{url:string}){
 try{return <a href={normalizeLinkedIn(url)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-fg">Perfil <ExternalLink className="h-3 w-3"/></a>;}catch{return <span className="text-xs text-muted">URL inválida</span>;}
}
export function LinkedInBoard({leads}:{leads:LiLead[]}){
 const [pending,start]=useTransition(),[error,setError]=useState(''),[active,setActive]=useState<Stage|null>(null);
 const [optimistic,setOptimistic]=useState<{id:string;stage:Stage}|null>(null);
 const ref=useRef<HTMLDivElement>(null),drag=useRef<string|null>(null),router=useRouter();
 const visible=leads.map(l=>optimistic?.id===l.id?{...l,stage:optimistic.stage}:l);
 function move(id:string,stage:Stage){if(pending||leads.find(l=>l.id===id)?.stage===stage)return;setError('');setOptimistic({id,stage});start(async()=>{try{const e=await moveLinkedInLead(id,stage);if(e)setError(e);router.refresh();}catch{setError('Não foi possível mover o lead.');}finally{setOptimistic(null);}});}
 return <div className="min-w-0">
 <div className="mb-3 flex items-center justify-between gap-2"><p className="text-xs text-muted">Arraste os cards entre as colunas ou altere a etapa no seletor.</p><div className="flex gap-1"><button className="btn btn-sm" aria-label="Colunas anteriores" onClick={()=>ref.current?.scrollBy({left:-260,behavior:'smooth'})}><ChevronLeft className="h-4 w-4"/></button><button className="btn btn-sm" aria-label="Próximas colunas" onClick={()=>ref.current?.scrollBy({left:260,behavior:'smooth'})}><ChevronRight className="h-4 w-4"/></button></div></div>
 {error&&<p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
 <div ref={ref} className="flex min-h-[400px] min-w-0 gap-3 overflow-x-auto pb-3">
 {(Object.keys(STAGES) as Stage[]).map(stage=>{const cards=visible.filter(l=>l.stage===stage);return <section key={stage} className={'w-[258px] shrink-0 rounded-xl border bg-subtle/50 p-2 '+(active===stage?'border-lime':'border-line')} onDragOver={e=>{if(drag.current&&!pending){e.preventDefault();setActive(stage);}}} onDragLeave={()=>setActive(null)} onDrop={e=>{e.preventDefault();if(drag.current)move(drag.current,stage);drag.current=null;setActive(null);}}>
 <header className="mb-2 flex justify-between border-b border-line p-2 text-xs font-semibold"><h2>{STAGES[stage]}</h2><span className="text-muted">{cards.length}</span></header>
 <div className="space-y-2">{cards.map(l=><article key={l.id} draggable={!pending} onDragStart={e=>{drag.current=l.id;e.dataTransfer.setData('text/plain',l.id);e.dataTransfer.effectAllowed='move';}} onDragEnd={()=>{drag.current=null;setActive(null);}} className="card !p-3">
 <div className="flex gap-2"><GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted"/><div className="min-w-0"><h3 className="break-words text-sm font-semibold">{l.full_name}</h3><p className="mt-1 break-words text-xs text-muted">{l.role||'Cargo não informado'}</p><p className="text-xs text-muted">{l.company||'Empresa não informada'}</p></div></div>
 <div className="mt-3 flex flex-wrap items-center gap-2"><ProfileLink url={l.linkedin_url}/><select aria-label={'Etapa de '+l.full_name} className="input !w-auto !p-1 text-xs" disabled={pending} value={l.stage} onChange={e=>move(l.id,e.target.value as Stage)}>{Object.entries(STAGES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div></article>)}
 {!cards.length&&<div className="rounded-lg border border-dashed border-line p-4 text-center text-xs text-muted">Sem leads</div>}</div></section>;})}
 </div></div>;
}
