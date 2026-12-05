'use client';

import Link from 'next/link';
import {usePathname, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useRef, useState} from 'react';
import {
  BarChart3, BriefcaseBusiness, ChevronDown, ChevronRight, House,
  LayoutGrid, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Search,
  Settings, UsersRound, X, Megaphone,
} from 'lucide-react';
import {GROUP_ORDER,SECONDARY_GROUP,NAV_ORDER,type ModuleKey} from '@/lib/permissions';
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
  'Operação':BriefcaseBusiness,
  'Comercial':UsersRound,
  'Marketing':Megaphone,
  'Gestão':BarChart3,
  'Mais ferramentas':LayoutGrid,
};
const MARKETING_PAGES=[
  {key:'calendar',label:'Conteúdos'},
  {key:'schedule',label:'Agendamento'},
  {key:'analytics',label:'Redes sociais'},
  {key:'inbox',label:'Mensagens'},
  {key:'automation',label:'Automações'},
];

function MarketingLinks({onNavigate}:{onNavigate:()=>void}){
  const search=useSearchParams();
  const brand=search.get('brand')==='guria'?'guria':'muvens';
  const current=search.get('tab')||'overview';
  const pathname=usePathname();
  return <nav aria-label="Áreas da Central de Marketing" className="my-1 ml-7 space-y-0.5 border-l border-line pl-2.5">
    {MARKETING_PAGES.filter(page=>brand!=='muvens'||page.key!=='calendar').map(page=>{
      const active=pathname.startsWith('/marketing')&&current===page.key;
      return <Link key={page.key}
        href={'/marketing?brand='+brand+'&tab='+page.key}
        onClick={onNavigate}
        aria-current={active?'page':undefined}
        className={'block rounded-lg px-2.5 py-1.5 text-[12px] transition '+
          (active?'bg-lime/15 font-semibold text-fg':'text-muted hover:bg-subtle hover:text-fg')}>
        {page.label}
      </Link>;
    })}
  </nav>;
}

/** Navegação consistente em desktop e mobile; nunca exibe links sem permissão. */
export function Sidebar({items,userName,roleLabel,signOut,collapsed,onToggle}:Props){
  const pathname=usePathname();
  const [mobileOpen,setMobileOpen]=useState(false);
  const [expanded,setExpanded]=useState<string|null>(null);
  const [showMarketingLinks,setShowMarketingLinks]=useState(false);
  const [showPlanned,setShowPlanned]=useState(false);
  const [showSecondary,setShowSecondary]=useState(false);
  const mobileTrigger=useRef<HTMLButtonElement|null>(null);
  const closeButton=useRef<HTMLButtonElement|null>(null);
  const home=items.find(item=>item.key==='dashboard');
  const settings=items.find(item=>item.key==='configuracoes'&&item.phase===1);
  const planned=items.filter(item=>item.phase>1);
  const primary=items.filter(item=>item.phase===1&&item.key!=='dashboard'&&item.key!=='configuracoes');
  const secondary=primary.filter(item=>item.group===SECONDARY_GROUP);
  const groups=GROUP_ORDER.map(g=>({name:g,items:primary.filter(item=>item.group===g).sort((a,b)=>NAV_ORDER.indexOf(a.key as ModuleKey)-NAV_ORDER.indexOf(b.key as ModuleKey))}))
    .filter(group=>group.items.length);
  const isActive=(item:NavItem)=>
    pathname===item.href||pathname.startsWith(item.href+'/');
  const isHome=!!home&&isActive(home);

  useEffect(()=>{
    const current=groups.find(group=>group.items.some(item=>isActive(item)));
    // A seção que contém a página ativa tem prioridade; fora dela,
    // restaura a última seção escolhida pelo usuário.
    let remembered='Operação';
    try {
      const stored=localStorage.getItem('muvens-nav-expanded');
      if(stored&&GROUP_ORDER.some(group=>group===stored))remembered=stored;
    } catch { /* preferências indisponíveis */ }
    setExpanded(current?.name??remembered);
    if(secondary.some(isActive))setShowSecondary(true);
    setShowMarketingLinks(pathname.startsWith('/marketing'));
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
    (compact?'mx-auto h-10 w-10 justify-center ':'gap-2.5 px-3 py-2 ')+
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

  const nav=(compact:boolean)=><nav aria-label="Navegação principal"
    className={'min-h-0 flex-1 overflow-y-auto overscroll-contain py-3 [scrollbar-width:thin] '+
      (compact?'space-y-2 px-2':'space-y-2 px-2.5')}>
    {home&&<Link href={home.href} onClick={close} aria-current={isHome?'page':undefined}
      title="Início" aria-label={compact?'Início':undefined}
      className={linkStyle(isHome,compact)}>
      <House aria-hidden className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8}/>
      {!compact&&<span>Início</span>}
    </Link>}
    <div className={'my-3 border-t border-line/70 '+(compact?'mx-2':'mx-2.5')}/>

    {groups.map(group=>{
      const menuId='muvens-menu-'+group.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,'-');
      const IconComponent=GROUP_ICONS[group.name as keyof typeof GROUP_ICONS];
      const active=group.items.some(isActive);
      const open=true;
      return <section key={group.name} aria-label={group.name} className="min-w-0">
        {compact?
          <button type="button" title={'Abrir '+group.name} aria-label={'Abrir '+group.name}
            className={'mx-auto grid h-10 w-10 place-items-center rounded-xl transition-colors '+
              (active?'bg-lime/20 text-fg':'text-muted hover:bg-subtle hover:text-fg')}
            onClick={()=>{setExpanded(group.name);try{localStorage.setItem('muvens-nav-expanded',group.name);}catch{}onToggle();}}>
            <IconComponent className="h-[19px] w-[19px]" aria-hidden/>
          </button>
        :<>
          <div className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-wider text-muted">{group.name}</div>
          {open&&<div id={menuId} className="mt-0.5 space-y-0.5 pl-2.5">
            {group.items.map(item=>{
              const selected=isActive(item);
              return <div key={item.key}>
                <div className="flex min-w-0 items-center gap-0.5">
                  <Link href={item.href} onClick={()=>{close();if(item.key==='marketing')setShowMarketingLinks(true);}}
                    aria-current={selected?'page':undefined} className={linkStyle(selected)+' min-w-0 flex-1'}>
                    <Icon name={item.icon}/>
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  </Link>
                  {item.key==='marketing'&&<button type="button" aria-label="Mostrar áreas de Marketing"
                    aria-expanded={showMarketingLinks}
                    onClick={()=>setShowMarketingLinks(value=>!value)}
                    className="grid h-9 w-7 shrink-0 place-items-center rounded-lg text-muted hover:bg-subtle">
                    <ChevronRight className={'h-3.5 w-3.5 transition-transform '+(showMarketingLinks?'rotate-90':'')} aria-hidden/>
                  </button>}
                </div>
                {item.key==='marketing'&&showMarketingLinks&&<Suspense fallback={null}>
                  <MarketingLinks onNavigate={close}/>
                </Suspense>}
              </div>;
            })}
          </div>}
        </>}
      </section>;
    })}
    {secondary.length>0&&(compact?<button type="button" aria-label="Mais ferramentas" title="Mais ferramentas" onClick={()=>{setShowSecondary(true);onToggle();}} className="mx-auto grid h-10 w-10 place-items-center rounded-xl text-muted hover:bg-subtle"><LayoutGrid className="h-5 w-5"/></button>:<section className="border-t border-line/60 pt-2">
      <button type="button" aria-expanded={showSecondary} onClick={()=>setShowSecondary(v=>!v)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-muted hover:bg-subtle"><LayoutGrid className="h-4 w-4"/><span className="flex-1 text-left">Mais ferramentas</span><ChevronDown className={'h-4 w-4 '+(showSecondary?'rotate-180':'')}/></button>
      {showSecondary&&secondary.map(item=><Link key={item.key} href={item.href} onClick={close} aria-current={isActive(item)?'page':undefined} className={linkStyle(isActive(item))}><Icon name={item.icon}/><span className="truncate">{item.label}</span></Link>)}
    </section>)}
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
