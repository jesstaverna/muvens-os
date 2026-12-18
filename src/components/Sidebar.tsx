'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect, useRef, useState} from 'react';
import {
  Building2, FolderKanban, LayoutDashboard, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Search,
  Settings, X, Megaphone, Handshake, Wallet, type LucideIcon } from 'lucide-react';
import {v2ActiveSection,v2Sections,type V2SectionKey} from '@/lib/navigation-v2';

export interface NavItem {
  key:string;label:string;href:string;icon:string;phase:number;group:string;
}
interface Props {
  items:NavItem[];
  userName:string;
  roleLabel:string;
  signOut:()=>Promise<void>;
  collapsed:boolean;
  onToggle:()=>void;
}
export const SECTION_ICONS:Record<V2SectionKey,LucideIcon>={
  'visao-geral':LayoutDashboard,
  comercial:Handshake,
  clientes:Building2,
  projetos:FolderKanban,
  marketing:Megaphone,
  financeiro:Wallet,
  configuracoes:Settings,
};
/** Menu da 2.0: 6 áreas fixas, sem submenu; os módulos de cada área viram abas no topo da tela. */
export function Sidebar({items,userName,roleLabel,signOut,collapsed,onToggle}:Props){
  const pathname=usePathname();
  const [mobileOpen,setMobileOpen]=useState(false);
  const mobileTrigger=useRef<HTMLButtonElement|null>(null);
  const closeButton=useRef<HTMLButtonElement|null>(null);
  const sections=v2Sections(items);
  const current=v2ActiveSection(sections,pathname);
  const main=sections.filter(section=>section.key!=='configuracoes');
  const settings=sections.find(section=>section.key==='configuracoes');

  useEffect(()=>{ setMobileOpen(false); },[pathname]);

  useEffect(()=>{
    const open=()=>setMobileOpen(true);
    window.addEventListener('muvens:open-menu',open);
    return ()=>window.removeEventListener('muvens:open-menu',open);
  },[]);
  useEffect(()=>{
    if(!mobileOpen)return;
    const previous=document.body.style.overflow;
    document.body.style.overflow='hidden';
    const handleKey=(event:KeyboardEvent)=>{
      if(event.key==='Escape')setMobileOpen(false);
    };
    window.addEventListener('keydown',handleKey);
    const frame=requestAnimationFrame(()=>closeButton.current?.focus());
    return ()=>{
      document.body.style.overflow=previous;
      window.removeEventListener('keydown',handleKey);
      cancelAnimationFrame(frame);
      mobileTrigger.current?.focus();
    };
  },[mobileOpen]);

  const close=()=>setMobileOpen(false);
  const openSearch=()=>{
    close();
    window.dispatchEvent(new Event('muvens:open-search'));
  };
  const linkStyle=(active:boolean,compact=false)=>
    'relative flex items-center rounded-xl text-[13px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime '+
    (compact?'mx-auto h-10 w-10 justify-center ':'gap-2.5 px-3 py-2.5 ')+
    (active?'bg-lime font-semibold text-black':'text-fg/80 hover:bg-subtle hover:text-fg');

  const brand=(compact:boolean)=><div className={'flex items-center gap-2.5 border-b border-line/60 pb-4 pt-5 '+
    (compact?'justify-center px-2':'px-4')}>
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-lime/20 bg-black p-1.5">
      <img src="/logo-muvens.svg" alt="" className="h-full w-full object-contain"/>
    </span>
    {!compact&&<span className="min-w-0 leading-tight">
      <span className="block text-[13px] font-bold tracking-[.06em]">MUVENS OS</span>
      <span className="block text-[11px] text-muted">Versão 2.0</span>
    </span>}
  </div>;

  const nav=(compact:boolean)=><nav aria-label="Navegação principal"
    className={'min-h-0 flex-1 overflow-y-auto overscroll-contain py-4 [scrollbar-width:thin] '+
      (compact?'space-y-1.5 px-2':'space-y-1 px-3')}>
    {main.map(section=>{
      const SectionIcon=SECTION_ICONS[section.key];
      const active=current?.key===section.key;
      return <Link key={section.key} href={section.href} onClick={close}
        title={section.label} aria-label={compact?section.label:undefined} aria-current={active?'page':undefined}
        className={linkStyle(active,compact)}>
        <SectionIcon aria-hidden className="h-[19px] w-[19px] shrink-0" strokeWidth={active?2:1.7}/>
        {!compact&&<span className="truncate">{section.label}</span>}
      </Link>;
    })}
  </nav>;

  const footer=(compact:boolean)=><div className={'shrink-0 border-t border-line/70 '+
    (compact?'space-y-1 p-2':'p-3')}>
    {settings&&<Link href={settings.href} onClick={close} aria-label={compact?'Configurações':undefined}
      title="Configurações" className={linkStyle(current?.key==='configuracoes',compact)}>
      <Settings aria-hidden className="h-[18px] w-[18px]"/>
      {!compact&&'Configurações'}
    </Link>}
    {!compact&&<div className="mt-3 flex items-center gap-2.5 rounded-xl bg-subtle/60 px-2.5 py-2">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-lime/40 bg-lime/10 text-xs font-bold text-fg">
        {userName.trim().split(/\s+/).map(piece=>piece[0]).slice(0,2).join('').toUpperCase()}
      </span>
      <div className="min-w-0">
        <div className="truncate text-[12px] font-semibold">{userName}</div>
        <div className="truncate text-[11px] text-muted">{roleLabel}</div>
      </div>
    </div>}
    <div className={'flex items-center gap-1 '+(compact?'flex-col':'mt-2')}>
      <form action={signOut} className={compact?'':'flex-1'}>
        <button type="submit" title="Sair" aria-label="Sair" className={'flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs text-muted hover:bg-subtle hover:text-fg '+
          (compact?'h-10 w-10':'w-full')}>
          <LogOut className="h-4 w-4"/>{!compact&&'Sair'}
        </button>
      </form>
      <button type="button" onClick={onToggle}
        title={compact?'Expandir menu':'Recolher menu'}
        aria-label={compact?'Expandir menu':'Recolher menu'}
        className={'hidden items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-fg lg:flex '+
          (compact?'h-10 w-10':'h-9 w-11')}>
        {compact?<PanelLeftOpen className="h-4 w-4"/>:<PanelLeftClose className="h-4 w-4"/>}
      </button>
    </div>
  </div>;

  return <>
    <div className="fixed inset-x-0 top-0 z-30 flex h-[55px] items-center justify-between border-b border-line bg-bg/95 px-4 backdrop-blur lg:hidden">
      <button ref={mobileTrigger} type="button" onClick={()=>setMobileOpen(true)}
        aria-label="Abrir menu" className="flex items-center gap-2 text-xs font-semibold tracking-wide">
        <img src="/logo-muvens.svg" alt="" className="h-6 w-6 object-contain"/>
        <span>MUVENS OS</span><Menu className="ml-1 h-4 w-4" aria-hidden/>
      </button>
      <button type="button" onClick={openSearch} aria-label="Buscar no sistema"
        className="grid h-9 w-9 place-items-center rounded-lg border border-line">
        <Search className="h-4 w-4"/>
      </button>
    </div>
    <aside className={'fixed inset-y-0 left-0 z-20 hidden flex-col border-r border-line bg-surface transition-[width] lg:flex '+
      (collapsed?'w-[68px]':'w-64')}>
      {brand(collapsed)}{nav(collapsed)}{footer(collapsed)}
    </aside>
    {mobileOpen&&<div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu do MUVENS OS">
      <button type="button" className="absolute inset-0 bg-black/60" aria-label="Fechar menu" onClick={close}/>
      <aside className="absolute inset-y-0 left-0 flex w-[284px] max-w-[85vw] flex-col bg-surface shadow-2xl">
        <button ref={closeButton} type="button" onClick={close} aria-label="Fechar menu"
          className="absolute right-3 top-5 z-10 grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-subtle">
          <X className="h-5 w-5"/>
        </button>
        {brand(false)}{nav(false)}{footer(false)}
      </aside>
    </div>}
  </>;
}
