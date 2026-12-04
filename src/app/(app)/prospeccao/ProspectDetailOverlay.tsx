'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useCallback,useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {ChevronLeft,ChevronRight,ClipboardList,ExternalLink,X,MessageSquare,FileText,Users,CheckCircle2,Clock} from 'lucide-react';
import {
  prospectModalHref,prospectBoardHref,type ProspectModalSource,type ProspectNavItem
} from '@/lib/prospecting/modal-navigation';

const sections=[
  {id:'prospect-summary',label:'Resumo',icon:ClipboardList},
  {id:'prospect-contacts',label:'Contatos',icon:Users},
  {id:'prospect-approach',label:'Mensagens e follow-ups',icon:MessageSquare},
  {id:'prospect-diagnostic',label:'Diagnóstico',icon:FileText},
  {id:'prospect-qualification',label:'Qualificação',icon:CheckCircle2},
  {id:'prospect-history',label:'Histórico',icon:Clock}
] as const;

export function ProspectDetailOverlay({
  id,name,source,previous,next,children,
}:{
  id:string;
  name:string;
  source:ProspectModalSource;
  previous:ProspectNavItem|null;
  next:ProspectNavItem|null;
  children:ReactNode;
}){
  const router=useRouter();
  const titleId=useId();
  const panelRef=useRef<HTMLDivElement>(null);
  const closeRef=useRef<HTMLButtonElement>(null);
  const scrollRef=useRef<HTMLDivElement>(null);
  const [active,setActive]=useState<string>('prospect-summary');
  const close=useCallback(()=>{
    if(window.history.length>1)router.back();
    else router.replace(prospectBoardHref(source),{scroll:false});
  },[router,source]);

  useEffect(()=>{
    const previousFocus=document.activeElement instanceof HTMLElement
      ?document.activeElement:null;
    const beforeOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    closeRef.current?.focus();

    const keydown=(event:globalThis.KeyboardEvent)=>{
      if(event.key==='Escape'){
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if(event.key!=='Tab')return;
      const focusables=[...(panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
      )??[])].filter(el=>el.getClientRects().length>0);
      if(!focusables.length){
        event.preventDefault();
        closeRef.current?.focus();
        return;
      }
      const first=focusables[0],last=focusables[focusables.length-1];
      const current=document.activeElement;
      if(event.shiftKey&&(current===first||!panelRef.current?.contains(current))){
        event.preventDefault();last.focus();
      }else if(!event.shiftKey&&(current===last||!panelRef.current?.contains(current))){
        event.preventDefault();first.focus();
      }
    };

    document.addEventListener('keydown',keydown,true);
    return ()=>{
      document.removeEventListener('keydown',keydown,true);
      document.body.style.overflow=beforeOverflow;
      if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
    };
  },[close]);

  useEffect(()=>{
    setActive('prospect-summary');
    scrollRef.current?.scrollTo({top:0,behavior:'auto'});
  },[id]);

  function goToSection(section:string){
    const viewport=scrollRef.current;
    const target=viewport?.querySelector<HTMLElement>('#'+section);
    if(!viewport||!target)return;
    if(target instanceof HTMLDetailsElement)target.open=true;
    setActive(section);
    const offset=target.getBoundingClientRect().top-viewport.getBoundingClientRect().top;
    viewport.scrollTo({top:viewport.scrollTop+offset-16,behavior:'smooth'});
  }

  // The route is intercepted only for in-app navigation. Opening the URL directly
  // still renders the existing full-page detail, so bookmarking remains possible.
  return <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-hidden p-0 sm:p-4"
    data-prospect-modal="true">
    <div aria-hidden="true" className="absolute inset-0 bg-black/75 backdrop-blur-[5px]"/>
    <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId}
      className="relative z-10 flex h-[100dvh] w-full min-w-0 flex-col overflow-hidden border border-line bg-surface shadow-2xl sm:h-[min(94dvh,1000px)] sm:w-[min(94vw,1080px)] sm:rounded-2xl">
      <header className="shrink-0 border-b border-line bg-surface">
        <div className="flex min-w-0 items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <ClipboardList className="h-4 w-4 shrink-0 text-lime" aria-hidden/>
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-muted">Prospecção <span aria-hidden>›</span> Detalhes</p>
              <h2 id={titleId} className="truncate text-[14px] font-semibold sm:text-base" title={name}>{name}</h2>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <a href={'/prospeccao/'+id}
              title="Abrir a ficha em uma página própria"
              className="hidden items-center gap-1.5 rounded-lg border border-line px-2.5 py-2 text-[11px] font-medium text-muted hover:text-fg sm:inline-flex">
              <ExternalLink className="h-3.5 w-3.5" aria-hidden/> Abrir página
            </a>
            <Link href={previous?prospectModalHref(previous.id,source):prospectModalHref(id,source)}
              replace scroll={false} prefetch={false} aria-disabled={!previous}
              tabIndex={previous?0:-1}
              onClick={event=>{if(!previous)event.preventDefault();}}
              title={previous?'Anterior: '+previous.name:'Nenhum prospecto anterior'}
              className={'grid h-9 w-9 place-items-center rounded-lg border border-line '+
                (previous?'hover:bg-subtle':'pointer-events-none opacity-30')}>
              <ChevronLeft className="h-4 w-4" aria-hidden/>
              <span className="sr-only">Prospecto anterior</span>
            </Link>
            <Link href={next?prospectModalHref(next.id,source):prospectModalHref(id,source)}
              replace scroll={false} prefetch={false} aria-disabled={!next}
              tabIndex={next?0:-1}
              onClick={event=>{if(!next)event.preventDefault();}}
              title={next?'Próximo: '+next.name:'Nenhum próximo prospecto'}
              className={'grid h-9 w-9 place-items-center rounded-lg border border-line '+
                (next?'hover:bg-subtle':'pointer-events-none opacity-30')}>
              <ChevronRight className="h-4 w-4" aria-hidden/>
              <span className="sr-only">Próximo prospecto</span>
            </Link>
            <button ref={closeRef} type="button" onClick={close}
              aria-label="Fechar detalhes e voltar à prospecção"
              className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted hover:bg-subtle hover:text-fg">
              <X className="h-4 w-4" aria-hidden/>
            </button>
          </div>
        </div>
        <nav aria-label="Seções do prospecto" className="flex gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:thin] sm:px-5">
          {sections.map(section=><button key={section.id} type="button"
            onClick={()=>goToSection(section.id)}
            aria-current={active===section.id?'location':undefined}
            className={'shrink-0 rounded-lg px-3 py-2 text-[11px] font-semibold transition-colors '+
              (active===section.id?'bg-lime text-black':'text-muted hover:bg-subtle hover:text-fg')}>
            <section.icon className="inline h-3.5 w-3.5 mr-1.5" aria-hidden/>{section.label}
          </button>)}
        </nav>
      </header>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pb-[max(2rem,env(safe-area-inset-bottom))] sm:p-5">
        {children}
      </div>
    </div>
  </div>;
}
