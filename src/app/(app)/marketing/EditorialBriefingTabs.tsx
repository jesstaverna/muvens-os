'use client';

import { useId, useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toggleEditorialCheck } from './editorial-actions';
import { Copy, Check, FileText, Palette, Sparkles, MessageSquare, ListChecks, Image as ImageIcon, AlignLeft } from 'lucide-react';

const headers = ['COPY / ROTEIRO','DIREÇÃO','PROMPT GEMINI','COMANDO CLAUDE','LEGENDA','MANYCHAT','CHECKLIST'] as const;
type Header = typeof headers[number];
const tabs = [
  { key: 'content', label: 'Conteúdo', icon: FileText },
  { key: 'direction', label: 'Direção', icon: Palette },
  { key: 'prompts', label: 'Prompts', icon: Sparkles },
  { key: 'caption', label: 'Legenda', icon: AlignLeft },
  { key: 'automation', label: 'ManyChat', icon: MessageSquare },
  { key: 'checklist', label: 'Checklist', icon: ListChecks },
  { key: 'media', label: 'Mídias', icon: ImageIcon },
] as const;
type Tab = typeof tabs[number]['key'];
function parseBriefing(description: string) {
  const sections: Partial<Record<Header, string>> = {};
  const lines = description.replace(/\r\n/g,'\n').split('\n');
  let heading: Header | undefined;
  let buffer: string[] = [];
  let overview = '';
  const flush = () => {
    const value = buffer.join('\n').trim();
    if (heading) sections[heading] = value; else overview = value;
    buffer = [];
  };
  for (const line of lines) {
    const candidate = headers.find(h => h === line.trim());
    // Match only top-level headings, in order; embedded "COPY:" and "DIREÇÃO:" remain intact.
    if (candidate && (!heading || headers.indexOf(candidate) > headers.indexOf(heading))) {
      flush(); heading = candidate;
    } else buffer.push(line);
  }
  flush();
  return { overview, sections };
}
function Copyable({ text, label }: { text: string; label: string }) {
  const [state,setState] = useState<'idle'|'copied'|'failed'>('idle');
  return <div className="min-w-0 rounded-xl border border-line p-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h5 className="text-sm font-semibold">{label}</h5>
      {text && <button type="button" className="btn btn-sm" onClick={async()=>{
        try { await navigator.clipboard.writeText(text); setState('copied'); }
        catch { setState('failed'); }
      }}>{state==='copied'?<Check className="h-4 w-4"/>:<Copy className="h-4 w-4"/>}{state==='copied'?'Copiado':state==='failed'?'Tentar copiar':'Copiar'}</button>}
    </div>
    {state==='failed'&&<p role="status" className="mb-2 text-xs text-muted">Não foi possível copiar automaticamente. Selecione o texto manualmente.</p>}
    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{text || 'Ainda não preenchido.'}</p>
  </div>;
}
function checkItems(text:string) {
  return text.split('\n').flatMap(line=>{
    const m=line.match(/^\s*\[([ xX])\]\s+(.+)$/);
    return m?[{checked:m[1].toLowerCase()==='x',label:m[2].trim()}]:[];
  });
}
function Progress({items}:{items:{checked:boolean;label:string}[]}) {
  if(!items.length)return null;
  const done=items.filter(i=>i.checked).length;
  const percent=Math.round(100*done/items.length);
  return <div className="mt-2 space-y-1">
    <div className="flex items-center justify-between text-xs text-muted"><span>{done}/{items.length} etapas</span><span className="font-medium tabular-nums">{percent}%</span></div>
    <div role="progressbar" aria-label="Progresso de produção" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-subtle"><div className="h-full rounded-full bg-lime transition-all" style={{width:percent+'%'}}/></div>
  </div>;
}
export function EditorialProgress({description}:{description:string|null}) {
  return <Progress items={checkItems(parseBriefing(description??'').sections['CHECKLIST']??'')}/>;
}
function Checklist({text,activityId}:{text:string;activityId:string}) {
  const items=checkItems(text);
  const router=useRouter();
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const [override,setOverride]=useState<Record<number,boolean>>({});
  const displayed=items.map((item,i)=>({...item,checked:override[i]??item.checked}));
  async function toggle(i:number,checked:boolean) {
    setPending(true);setError('');
    try {
      const result=await toggleEditorialCheck(activityId,i,items[i].label,checked);
      if(result.ok){setOverride(prev=>({...prev,[i]:checked}));router.refresh();}
      else setError(result.message??'Não foi possível salvar.');
    } catch {setError('Não foi possível salvar. Tente novamente.');}
    finally {setPending(false);}
  }
  if(!items.length)return <Copyable text={text} label="Checklist de produção"/>;
  return <div className="rounded-xl border border-line p-4">
    <h5 className="text-sm font-semibold">Checklist de produção</h5>
    <Progress items={displayed}/>
    <div className="mt-4 divide-y divide-line">{displayed.map((item,i)=><label key={i+item.label} className="flex cursor-pointer items-start gap-3 py-3 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-lime" checked={item.checked} disabled={pending} onChange={e=>void toggle(i,e.target.checked)}/><span className={item.checked?'text-muted line-through':''}>{item.label}</span></label>)}</div>
    <p role="status" className="mt-2 text-xs text-muted">{pending?'Salvando…':error||'Progresso salvo no briefing da publicação.'}</p>
  </div>;
}
export function EditorialBriefingTabs({ description, cta, destination, activityId, mode='all' }: { description: string | null; cta: string | null; destination: string | null; activityId: string; mode?: 'all' | 'briefing' | 'steps' }) {
  const [active,setActive]=useState<Tab>('content');
  const id=useId();
  const refs=useRef<Array<HTMLButtonElement|null>>([]);
  const {overview,sections}=parseBriefing(description??'');
  if (mode === 'steps') {
    return <section aria-label="Etapas do conteúdo" className="min-w-0 space-y-3">
      <Checklist activityId={activityId} text={sections['CHECKLIST']??''} />
    </section>;
  }
  const availableTabs=mode==='briefing'?tabs.filter(t=>t.key!=='checklist'):tabs;

  const blocks=active==='content'?[{label:'Copy dos cards / roteiro / arte',text:sections['COPY / ROTEIRO']??''}]:
    active==='direction'?[{label:'Direção de arte e produção',text:sections['DIREÇÃO']??''}]:
    active==='prompts'?[{label:'Prompts Gemini',text:sections['PROMPT GEMINI']??''},{label:'Comando Claude',text:sections['COMANDO CLAUDE']??''}]:
    active==='caption'?[{label:'Legenda completa',text:sections['LEGENDA']??''}]:
    active==='automation'?[{label:'Fluxo de mensagens',text:sections['MANYCHAT']??''}]:
    [];
  return <section className="mt-4 min-w-0 space-y-3 border-t border-line pt-4">
    {overview&&<details className="rounded-lg bg-subtle p-3"><summary className="cursor-pointer text-xs font-semibold">Resumo do briefing</summary><p className="mt-2 whitespace-pre-wrap break-words text-xs text-muted">{overview}</p></details>}
    <div role="tablist" aria-label="Seções do briefing" className="flex gap-1 overflow-x-auto border-b border-line pb-2">
      {availableTabs.map((t,i)=><button key={t.key} ref={el=>{refs.current[i]=el}} id={id+'-'+t.key} role="tab" type="button" aria-selected={active===t.key} aria-controls={id+'-panel'} tabIndex={active===t.key?0:-1} onClick={()=>setActive(t.key)} onKeyDown={e=>{
        const next=e.key==='ArrowRight'?(i+1)%availableTabs.length:e.key==='ArrowLeft'?(i-1+availableTabs.length)%availableTabs.length:e.key==='Home'?0:e.key==='End'?availableTabs.length-1:-1;
        if(next>=0){e.preventDefault();setActive(availableTabs[next].key);refs.current[next]?.focus();}
      }} className={'btn btn-sm shrink-0 '+(active===t.key?'btn-primary':'')}><t.icon className="h-4 w-4"/>{t.label}</button>)}
    </div>
    <div role="tabpanel" id={id+'-panel'} aria-labelledby={id+'-'+active} className="min-w-0 space-y-3">
      {blocks.map(b=><Copyable key={active+b.label} label={b.label} text={b.text}/>)}
      {active==='checklist'&&<Checklist key={activityId+sections['CHECKLIST']} activityId={activityId} text={sections['CHECKLIST']??''}/>}
      {active==='automation'&&<div className="space-y-2 text-sm">{cta&&<p>CTA: {cta}</p>}{destination&&<p className="break-all text-xs text-muted">Destino: {destination}</p>}</div>}
      {active==='media'&&<div className="rounded-xl border border-line p-4"><p className="text-sm text-muted">Anexe, organize e revise as artes e vídeos deste conteúdo.</p><Link href={'/marketing/midias/'+activityId} className="btn btn-sm mt-3">Abrir artes e vídeos</Link></div>}
    </div>
  </section>;
}
