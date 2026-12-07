'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect, useRef, useState} from 'react';
import {
  BarChart3, BriefcaseBusiness, ChevronDown, House,
  LayoutGrid, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Search,
  Settings, UsersRound, X, Megaphone, Handshake } from 'lucide-react';
import {isNavigationActive,navigationSections} from '@/lib/navigation';
import {Icon} from './Icon';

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
const GROUP_ICONS={
  'Meu trabalho':BriefcaseBusiness,
  'Comercial':Handshake,
  'Clientes':UsersRound,
  'Marketing':Megaphone,
  'Gestão':BarChart3,
  'Mais ferramentas':LayoutGrid,
};
/** Navegação consistente em desktop e mobile; nunca exibe links sem permissão. */
export function Sidebar({items,userName,roleLabel,signOut,collapsed,onToggle}:Props){
  const pathname=usePathname();
  const [mobileOpen,setMobileOpen]=useState(false);
  const [expanded,setExpanded]=useState<string|null>(null);
  const [showPlanned,setShowPlanned]=useState(false);
  const mobileTrigger=useRef<HTMLButtonElement|null>(null);
  const closeButton=useRef<HTMLButtonElement|null>(null);
  const {home,settings,planned,daily,groups}=navigationSections(items);
  const isActive=(item:NavItem)=>isNavigationActive(pathname,item.href);
  const isHome=!!home&&isActive(home);

  useEffect(()=>{
    const current=groups.find(group=>group.items.some(item=>isActive(item)));
    // A seção que contém a página ativa tem prioridade; fora dela,
    // restaura a última seção escolhida pelo usuário.
    let remembered:string|null=groups[0]?.name??null;
    try {
      const stored=localStorage.getItem('muvens-nav-expanded');
      if(stored&&groups.some(group=>group.name===stored))remembered=stored;
    } catch { /* preferências indisponíveis */ }
    setExpanded(current?.name??remembered);
    setMobileOpen(false);
  },[pathname]);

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
      <span className="block text-[11px] text-muted">Central da agência</span>
    </span>}
  </div>;

  const nav=(compact:boolean,surface:string)=><nav aria-label="Navegação principal"
    className={'min-h-0 flex-1 overflow-y-auto overscroll-contain py-3 [scrollbar-width:thin] '+
      (compact?'space-y-2 px-2':'space-y-2 px-2.5')}>
    {home&&<Link href={home.href} onClick={close} aria-current={isHome?'page':undefined}
      title="Início" aria-label={compact?'Início':undefined}
      className={linkStyle(isHome,compact)}>
      <House aria-hidden className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8}/>
      {!compact&&<span>Início</span>}
    </Link>}
    {!compact&&<p className="px-3 pt-2 text-[10px] font-semibold uppercase tracking-wide text-muted">Dia a dia</p>}
    <div className="space-y-0.5">
      {daily.map(item=><Link key={item.key} href={item.href} onClick={close}
        title={item.label} aria-label={compact?item.label:undefined} aria-current={isActive(item)?'page':undefined}
        className={linkStyle(isActive(item),compact)}>
        <Icon name={item.icon}/>{!compact&&<span className="truncate">{item.label}</span>}
      </Link>)}
    </div>
    <div className={'my-3 border-t border-line/70 '+(compact?'mx-2':'mx-2.5')}/>
    {!compact&&<p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Outras áreas</p>}

    {groups.map(group=>{
      const menuId='muvens-menu-'+surface+'-'+group.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,'-');
      const IconComponent=GROUP_ICONS[group.name as keyof typeof GROUP_ICONS];
      const active=group.items.some(isActive);
      const open=expanded===group.name;
      return <section key={group.name} aria-label={group.name} className="min-w-0">
        {compact?
          <button type="button" title={'Abrir '+group.name} aria-label={'Abrir '+group.name}
            className={'mx-auto grid h-10 w-10 place-items-center rounded-xl transition-colors '+
              (active?'bg-lime/20 text-fg':'text-muted hover:bg-subtle hover:text-fg')}
            onClick={()=>{setExpanded(group.name);try{localStorage.setItem('muvens-nav-expanded',group.name);}catch{}onToggle();}}>
            <IconComponent className="h-[19px] w-[19px]" aria-hidden/>
          </button>
        :<>
          <button type="button" aria-expanded={open} aria-controls={menuId}
            onClick={()=>{const next=open?null:group.name;setExpanded(next);try{if(next)localStorage.setItem('muvens-nav-expanded',next);}catch{}}}
            className={'flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[12.5px] font-semibold transition-colors '+
              (active?'text-fg':'text-muted hover:bg-subtle hover:text-fg')}>
            <IconComponent className="h-[17px] w-[17px] shrink-0" aria-hidden/>
            <span className="min-w-0 flex-1 truncate">{group.name}</span>
            <ChevronDown className={'h-4 w-4 shrink-0 transition-transform '+(open?'rotate-180':'')} aria-hidden/>
          </button>
          {open&&<div id={menuId} className="mt-0.5 space-y-0.5 pl-2.5">
            {group.items.map(item=><Link key={item.key} href={item.href} onClick={close}
              aria-current={isActive(item)?'page':undefined} className={linkStyle(isActive(item))}>
              <Icon name={item.icon}/><span className="min-w-0 flex-1 truncate">{item.label}</span>
            </Link>)}
          </div>}
        </>}
      </section>;
    })}
    {!compact&&planned.length>0&&<section className="mt-5 border-t border-line/70 px-2 pt-3">
      <button type="button" aria-expanded={showPlanned} onClick={()=>setShowPlanned(value=>!value)}
        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-[11px] text-muted hover:bg-subtle">
        <span className="flex-1 text-left">Em breve</span>
        <span className="rounded-full bg-subtle px-2 py-0.5 tabular-nums">{planned.length}</span>
        <ChevronDown className={'h-3.5 w-3.5 transition-transform '+(showPlanned?'rotate-180':'')}/>
      </button>
      {showPlanned&&<div className="space-y-0.5">
        {planned.map(item=><Link key={item.key} href={item.href} onClick={close}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] text-muted hover:bg-subtle hover:text-fg">
          <Icon name={item.icon}/><span className="min-w-0 flex-1 truncate">{item.label}</span>
          <span className="rounded-md bg-subtle px-1.5 py-0.5 text-[10px]">Em breve</span>
        </Link>)}
      </div>}
    </section>}
  </nav>;

  const footer=(compact:boolean)=><div className={'shrink-0 border-t border-line/70 '+
    (compact?'space-y-1 p-2':'p-3')}>
    {settings&&<Link href={settings.href} onClick={close} aria-label={compact?'Configurações':undefined}
      title="Configurações" className={linkStyle(isActive(settings),compact)}>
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
      {brand(collapsed)}{nav(collapsed,'desktop')}{footer(collapsed)}
    </aside>
    {mobileOpen&&<div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu do MUVENS OS">
      <button type="button" className="absolute inset-0 bg-black/60" aria-label="Fechar menu" onClick={close}/>
      <aside className="absolute inset-y-0 left-0 flex w-[284px] max-w-[85vw] flex-col bg-surface shadow-2xl">
        <button ref={closeButton} type="button" onClick={close} aria-label="Fechar menu"
          className="absolute right-3 top-5 z-10 grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-subtle">
          <X className="h-5 w-5"/>
        </button>
        {brand(false)}{nav(false,'mobile')}{footer(false)}
      </aside>
    </div>}
  </>;
}
