'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useCallback,useEffect,useId,useRef,type ReactNode} from 'react';
import {ArrowUpRight,ChevronLeft,ChevronRight,X} from 'lucide-react';

export type RecordOverlayNeighbor={href:string;label:string};
export type RecordOverlayWidth='standard'|'comfortable';

type Props={
  title:string;
  subtitle?:string|null;
  eyebrow?:string;
  fullPageHref:string;
  previous?:RecordOverlayNeighbor|null;
  next?:RecordOverlayNeighbor|null;
  width?:RecordOverlayWidth;
  children:ReactNode;
};

/**
 * Shared UI standard for contextual details opened from Kanban/cards.
 *
 * Routing remains owned by each feature's Next.js intercepted + parallel route:
 * a direct URL still opens the original page; internal card navigation preserves
 * the parent dashboard. This component never reads or modifies application data.
 */
export function ContextualRecordOverlay({
  title,subtitle,eyebrow='Detalhes',fullPageHref,
  previous=null,next=null,width='standard',children
}:Props){
  const router=useRouter();
  const titleId=useId();
  const panelRef=useRef<HTMLDivElement>(null);
  const closeRef=useRef<HTMLButtonElement>(null);
  const close=useCallback(()=>router.back(),[router]);

  useEffect(()=>{
    const beforeFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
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
      const controls=Array.from(panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
      )??[]).filter(el=>el.getClientRects().length>0&&el.getAttribute('aria-disabled')!=='true');
      if(!controls.length){
        event.preventDefault();
        closeRef.current?.focus();
        return;
      }
      const first=controls[0],last=controls[controls.length-1],focused=document.activeElement;
      if(event.shiftKey&&(focused===first||!panelRef.current?.contains(focused))){
        event.preventDefault();
        last.focus();
      }else if(!event.shiftKey&&(focused===last||!panelRef.current?.contains(focused))){
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown',keydown,true);
    return ()=>{
      document.removeEventListener('keydown',keydown,true);
      document.body.style.overflow=beforeOverflow;
      if(beforeFocus?.isConnected)beforeFocus.focus({preventScroll:true});
    };
  },[close]);

  const neighbor=(item:RecordOverlayNeighbor|null,previousDirection:boolean)=>{
    const Icon=previousDirection?ChevronLeft:ChevronRight;
    const name=previousDirection?'Registro anterior':'Próximo registro';
    return item?<Link href={item.href} replace scroll={false} prefetch={false}
      title={name+': '+item.label} aria-label={name}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line text-muted transition hover:bg-subtle hover:text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime">
      <Icon className="h-4 w-4" aria-hidden/>
    </Link>:<span aria-disabled="true" title={name+' indisponível'}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line text-muted opacity-30">
      <Icon className="h-4 w-4" aria-hidden/>
      <span className="sr-only">{name} indisponível</span>
    </span>;
  };

  return <div data-record-overlay="true"
    className="fixed inset-0 z-[90] flex items-center justify-center overflow-hidden p-0 sm:p-4">
    <div className="absolute inset-0 bg-black/75 backdrop-blur-[6px]" aria-hidden="true"/>
    <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId}
      className={'relative z-10 flex h-[100dvh] w-full min-w-0 flex-col overflow-hidden border border-line bg-surface shadow-2xl sm:h-[min(92dvh,940px)] sm:rounded-2xl '+
        (width==='comfortable'?'sm:max-w-[1080px]':'sm:max-w-[940px]')}>
      <header className="shrink-0 border-b border-line bg-surface px-3 py-3 sm:px-5">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{eyebrow}</p>
            <h2 id={titleId} className="truncate text-[15px] font-semibold sm:text-[17px]" title={title}>{title}</h2>
            {subtitle&&<p className="mt-0.5 truncate text-xs text-muted" title={subtitle}>{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <a href={fullPageHref} title="Abrir em página própria"
              className="hidden h-9 items-center gap-1.5 rounded-lg border border-line px-2.5 text-[11px] font-semibold text-muted transition hover:bg-subtle hover:text-fg sm:inline-flex">
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden/> Abrir página
            </a>
            {neighbor(previous,true)}
            {neighbor(next,false)}
            <button ref={closeRef} type="button" onClick={close}
              aria-label="Fechar ficha e voltar ao painel"
              className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted transition hover:bg-subtle hover:text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime">
              <X className="h-4 w-4" aria-hidden/>
            </button>
          </div>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-5">
        {children}
      </div>
    </div>
  </div>;
}
