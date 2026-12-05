'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useCallback,useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {ChevronLeft,ChevronRight,ExternalLink,Handshake,X} from 'lucide-react';
import {leadModalHref,leadBoardHref,type LeadModalFilters} from '@/lib/leads/modal-navigation';

const sections=[
  {id:'lead-details',label:'Dados do lead'},
  {id:'lead-attribution',label:'Origem'},
  {id:'lead-qualification',label:'Qualificação'},
  {id:'lead-proposals',label:'Propostas'},
  {id:'lead-reminders',label:'Lembretes'},
  {id:'lead-history',label:'Histórico'}
] as const;

type NearbyLead={id:string;name:string};

export function LeadDetailOverlay({
  id,name,company,stage,filters,previous,next,children
}:{
  id:string;name:string;company:string|null;stage:string;
  filters:LeadModalFilters;
  previous:NearbyLead|null;next:NearbyLead|null;children:ReactNode;
}){
  const router=useRouter();
  const titleId=useId();
  const dialogRef=useRef<HTMLDivElement>(null);
  const closeRef=useRef<HTMLButtonElement>(null);
  const scrollRef=useRef<HTMLDivElement>(null);
  const [active,setActive]=useState<string>('lead-details');
  const close=useCallback(()=>{
    if(window.history.length>1)router.back();
    else router.replace(leadBoardHref(filters),{scroll:false});
  },[router,filters]);

  useEffect(()=>{
    const lastFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const oldOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    closeRef.current?.focus();
    const onKey=(event:globalThis.KeyboardEvent)=>{
      if(event.key==='Escape'){
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if(event.key!=='Tab')return;
      const all=Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
      )??[]).filter(el=>el.getClientRects().length>0&&el.getAttribute('aria-disabled')!=='true');
      if(!all.length){event.preventDefault();closeRef.current?.focus();return;}
      const first=all[0],last=all[all.length-1],focused=document.activeElement;
      if(event.shiftKey&&(focused===first||!dialogRef.current?.contains(focused))){
        event.preventDefault();last.focus();
      }else if(!event.shiftKey&&(focused===last||!dialogRef.current?.contains(focused))){
        event.preventDefault();first.focus();
      }
    };
    document.addEventListener('keydown',onKey,true);
    return()=>{
      document.removeEventListener('keydown',onKey,true);
      document.body.style.overflow=oldOverflow;
      if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
    };
  },[close]);

  useEffect(()=>{
    setActive('lead-details');
    scrollRef.current?.scrollTo({top:0,behavior:'auto'});
  },[id]);

  function jump(id:string){
    const viewport=scrollRef.current;
    const target=viewport?.querySelector<HTMLElement>('#'+id);
    if(!viewport||!target)return;
    setActive(id);
    const delta=target.getBoundingClientRect().top-viewport.getBoundingClientRect().top;
    viewport.scrollTo({top:viewport.scrollTop+delta-12,behavior:'smooth'});
  }

  const nextLink=(item:NearbyLead|null,label:string,direction:'previous'|'next')=>
    item?<Link href={leadModalHref(item.id,filters)} replace scroll={false} prefetch={false}
      title={label+': '+item.name}
      className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted hover:bg-subtle hover:text-fg">
      {direction==='previous'?<ChevronLeft className="h-4 w-4" aria-hidden/>:<ChevronRight className="h-4 w-4" aria-hidden/>}
      <span className="sr-only">{label}</span>
    </Link>
    :<span aria-disabled="true" title={'Nenhum '+(direction==='previous'?'lead anterior':'próximo lead')}
      className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted opacity-30">
      {direction==='previous'?<ChevronLeft className="h-4 w-4" aria-hidden/>:<ChevronRight className="h-4 w-4" aria-hidden/>}
      <span className="sr-only">{label} indisponível</span>
    </span>;

  return <div data-crm-lead-modal="true"
    className="fixed inset-0 z-[90] flex items-center justify-center overflow-hidden p-0 sm:p-4">
    <button type="button" onClick={close} tabIndex={-1} aria-label="Fechar ficha clicando fora da janela" className="absolute inset-0 cursor-default bg-black/75 backdrop-blur-[5px]"/>
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId}
      className="relative z-10 flex h-[100dvh] w-full min-w-0 flex-col overflow-hidden border border-line bg-surface shadow-2xl sm:h-[min(94dvh,1000px)] sm:w-[min(94vw,1080px)] sm:rounded-2xl">
      <header className="shrink-0 border-b border-line bg-surface">
        <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-lime text-black">
              <Handshake className="h-4 w-4" aria-hidden/>
            </span>
            <div className="min-w-0">
              <p className="truncate text-[10px] text-muted">CRM e Leads <span aria-hidden>›</span> Detalhes</p>
              <h2 id={titleId} className="truncate text-[14px] font-semibold sm:text-base" title={name}>{name}</h2>
              <p className="truncate text-[10px] text-muted">{company||'Sem empresa'} · {stage}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <a href={'/crm/'+id} title="Abrir ficha em página independente"
              className="hidden items-center gap-1.5 rounded-lg border border-line px-2.5 py-2 text-[11px] font-medium text-muted hover:text-fg sm:inline-flex">
              <ExternalLink className="h-3.5 w-3.5" aria-hidden/> Abrir página
            </a>
            {nextLink(previous,'Lead anterior','previous')}
            {nextLink(next,'Próximo lead','next')}
            <button type="button" ref={closeRef} onClick={close}
              aria-label="Fechar ficha e voltar ao CRM"
              className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted hover:bg-subtle hover:text-fg">
              <X className="h-4 w-4" aria-hidden/>
            </button>
          </div>
        </div>
        <nav aria-label="Seções do lead" className="flex items-center gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:thin] sm:px-5">
          {sections.map(section=><button key={section.id} type="button"
            aria-current={active===section.id?'location':undefined}
            onClick={()=>jump(section.id)}
            className={'shrink-0 rounded-lg px-3 py-2 text-[11px] font-semibold transition-colors '+
              (active===section.id?'bg-lime text-black':'text-muted hover:bg-subtle hover:text-fg')}>
            {section.label}
          </button>)}
        </nav>
      </header>
      <div ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pb-[max(2rem,env(safe-area-inset-bottom))] sm:p-5">
        {children}
      </div>
    </div>
  </div>;
}
