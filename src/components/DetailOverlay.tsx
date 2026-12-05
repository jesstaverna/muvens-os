'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useCallback,useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {ChevronLeft,ChevronRight,ExternalLink,X} from 'lucide-react';

/**
 * Padrão global Muvens OS para fichas de cards/Kanban.
 * Use route interception no módulo e mantenha a URL direta tradicional.
 */
export interface DetailOverlayProps{
  onClose?:()=>void;
  sections?:readonly {id:string;label:string}[];
  /** Layouts complexos podem usar rolagem própria sem duplicar padding. */
  bodyClassName?:string;
  /** Largura/altura personalizada para preservar mais do painel de fundo. */
  panelClassName?:string;
  backdropClassName?:string;
  previousAction?:{label:string;onClick:()=>void};
  nextAction?:{label:string;onClick:()=>void};
  title:string;
  eyebrow:string;
  subtitle?:string|null;
  fullHref:string;
  previous?:{href:string;label:string}|null;
  next?:{href:string;label:string}|null;
  children:ReactNode;
}
export function DetailOverlay({
  title,eyebrow,subtitle,fullHref,previous,next,previousAction,nextAction,onClose,bodyClassName,panelClassName,backdropClassName,sections,children,
}:DetailOverlayProps){
  const router=useRouter();
  const headingId=useId();
  const panel=useRef<HTMLDivElement>(null);
  const viewport=useRef<HTMLDivElement>(null);
  const [active,setActive]=useState(sections?.[0]?.id??'');
  function goToSection(id:string){const target=viewport.current?.querySelector<HTMLElement>('#'+id);if(!target||!viewport.current)return;if(target instanceof HTMLDetailsElement)target.open=true;setActive(id);viewport.current.scrollTo({top:viewport.current.scrollTop+target.getBoundingClientRect().top-viewport.current.getBoundingClientRect().top-12,behavior:'smooth'});}
  const closeButton=useRef<HTMLButtonElement>(null);
  const lastFocus=useRef<HTMLElement|null>(null);
  const onCloseRef=useRef(onClose);
  onCloseRef.current=onClose;
  const close=useCallback(()=>{if(onCloseRef.current)onCloseRef.current();else router.back();},[router]);

  useEffect(()=>{
    lastFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const oldOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    closeButton.current?.focus();
    function keyDown(event:globalThis.KeyboardEvent){
      if(event.key==='Escape'){
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if(event.key!=='Tab')return;
      const focusable=Array.from(panel.current?.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),iframe,input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
      )??[]).filter(el=>el.getClientRects().length>0&&el.getAttribute('aria-disabled')!=='true');
      if(!focusable.length){
        event.preventDefault();
        closeButton.current?.focus();
        return;
      }
      const first=focusable[0],last=focusable[focusable.length-1],current=document.activeElement;
      if(event.shiftKey&&(current===first||!panel.current?.contains(current))){
        event.preventDefault();
        last.focus();
      }else if(!event.shiftKey&&(current===last||!panel.current?.contains(current))){
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown',keyDown,true);
    return ()=>{
      document.removeEventListener('keydown',keyDown,true);
      document.body.style.overflow=oldOverflow;
      if(lastFocus.current?.isConnected)lastFocus.current.focus({preventScroll:true});
    };
  },[close]);

  return <div data-detail-overlay="true"
    className="fixed inset-0 z-[110] flex items-center justify-center p-0 sm:p-3 lg:p-5">
    <button type="button" onClick={close} tabIndex={-1} aria-label="Fechar ficha clicando fora da janela" className={"absolute inset-0 cursor-default "+(backdropClassName??"bg-black/75 backdrop-blur-[5px]")}/>
    <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={headingId}
      className={"relative z-10 flex h-[100dvh] w-full min-w-0 flex-col overflow-hidden border border-line bg-surface shadow-[0_28px_100px_rgba(0,0,0,.45)] sm:rounded-2xl "+(panelClassName??"sm:h-[94dvh] sm:w-[94vw] sm:max-w-[1440px]")}>
      <header className="shrink-0 border-b border-line bg-surface px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-muted">{eyebrow}</p>
            <h2 id={headingId} className="mt-1 truncate text-[16px] font-semibold tracking-tight sm:text-xl" title={title}>{title}</h2>
            {subtitle&&<p className="mt-1 truncate text-xs text-muted">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <a href={fullHref} target="_blank" rel="noopener noreferrer" title="Abrir detalhes em página completa"
              className="hidden items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-[11px] font-semibold text-muted hover:bg-subtle hover:text-fg sm:inline-flex">
              <ExternalLink className="h-3.5 w-3.5" aria-hidden/> Página completa
            </a>
            {previousAction?<button type="button" onClick={previousAction.onClick}
              title={'Anterior: '+previousAction.label} aria-label={'Anterior: '+previousAction.label}
              className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle">
              <ChevronLeft className="h-4 w-4" aria-hidden/>
            </button>:previous?<Link href={previous.href} replace scroll={false} prefetch={false}
              title={'Anterior: '+previous.label} aria-label={'Anterior: '+previous.label}
              className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle">
              <ChevronLeft className="h-4 w-4" aria-hidden/>
            </Link>:<span aria-disabled="true" aria-label="Anterior indisponível"
              className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted opacity-30">
              <ChevronLeft className="h-4 w-4" aria-hidden/>
            </span>}
            {nextAction?<button type="button" onClick={nextAction.onClick}
              title={'Próxima: '+nextAction.label} aria-label={'Próxima: '+nextAction.label}
              className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle">
              <ChevronRight className="h-4 w-4" aria-hidden/>
            </button>:next?<Link href={next.href} replace scroll={false} prefetch={false}
              title={'Próxima: '+next.label} aria-label={'Próxima: '+next.label}
              className="grid h-9 w-9 place-items-center rounded-lg border border-line hover:bg-subtle">
              <ChevronRight className="h-4 w-4" aria-hidden/>
            </Link>:<span aria-disabled="true" aria-label="Próxima indisponível"
              className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted opacity-30">
              <ChevronRight className="h-4 w-4" aria-hidden/>
            </span>}
            <button type="button" ref={closeButton} onClick={close}
              aria-label="Fechar e voltar ao painel"
              className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted hover:bg-subtle hover:text-fg">
              <X className="h-4 w-4" aria-hidden/>
            </button>
          </div>
        </div>
        {sections?.length?<nav aria-label="Seções da ficha" className="flex gap-1 overflow-x-auto pt-3">{sections.map(s=><button key={s.id} type="button" aria-current={active===s.id?'location':undefined} onClick={()=>goToSection(s.id)} className={'shrink-0 rounded-lg px-3 py-2 text-[11px] font-semibold '+(active===s.id?'bg-lime text-black':'text-muted hover:bg-subtle hover:text-fg')}>{s.label}</button>)}</nav>:null}
      </header>
      <div ref={viewport} className={bodyClassName??'min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5'}>
        {children}
      </div>
    </div>
  </div>;
}
