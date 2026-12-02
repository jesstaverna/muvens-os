'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GROUP_ORDER } from '@/lib/permissions';
import { Icon } from './Icon';

export interface NavItem { key: string; label: string; href: string; icon: string; phase: number; group: string }

interface Props { items: NavItem[]; userName: string; roleLabel: string; signOut: () => Promise<void>; collapsed: boolean; onToggle: () => void }

export function Sidebar({ items, userName, roleLabel, signOut, collapsed, onToggle }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    const openMenu = () => setOpen(true);
    window.addEventListener('muvens:open-menu', openMenu);
    return () => window.removeEventListener('muvens:open-menu', openMenu);
  }, []);
  const [closedGroups, setClosedGroups] = useState<Record<string, boolean>>({});
  useEffect(() => { try { setClosedGroups(JSON.parse(localStorage.getItem('muvens-nav') ?? '{}')); } catch { /* sem armazenamento */ } }, []);
  const toggleGroup = (g: string) => setClosedGroups((c) => { const n = { ...c, [g]: !(c[g] ?? !groups.find(x => x.g === g)?.list.some(isActive)) }; try { localStorage.setItem('muvens-nav', JSON.stringify(n)); } catch { /* ignora */ } return n; });
  const groups = GROUP_ORDER.map((g) => ({ g, list: items.filter((i) => i.group === g) })).filter((x) => x.list.length);
  const isActive = (m: NavItem) => pathname === m.href || pathname.startsWith(m.href + '/');

  /** compact = barra recolhida (só ícones) no desktop. */
  const nav = (compact: boolean) => (
    <nav aria-label="Menu principal" className={`flex-1 min-h-0 overflow-y-auto overscroll-contain py-1 [scrollbar-width:thin] [scrollbar-color:rgb(var(--line))_transparent] ${compact ? 'space-y-1 px-2' : 'space-y-2 px-2.5'}`}>
      {groups.map(({ g, list }) => {
        const single = list.length === 1 && g === 'Visão geral';
        const isOpen = compact || single || !(closedGroups[g] ?? !list.some(isActive));
        return (
          <div key={g} className={compact ? 'border-b border-line/60 pb-1 last:border-0' : ''}>
            {!compact && !single && <button type="button" onClick={() => toggleGroup(g)} aria-expanded={isOpen} className="flex w-full items-center justify-between px-2.5 pb-1 pt-1 text-[10px] font-medium uppercase tracking-wider text-muted hover:text-fg">{g}<ChevronDown className={`h-3.5 w-3.5 transition ${isOpen ? '' : '-rotate-90'}`} /></button>}
            {isOpen && <div className="space-y-0.5">{list.map((m) => {
              const active = isActive(m);
              return (
                <Link key={m.key} href={m.href} onClick={() => setOpen(false)} aria-current={active ? 'page' : undefined} title={m.label} aria-label={compact ? m.label : undefined}
                  className={`flex items-center rounded-lg text-[13px] transition ${compact ? 'justify-center p-2.5' : 'gap-2.5 px-2.5 py-2'} ${active ? 'bg-lime font-semibold text-black' : 'text-fg/80 hover:bg-subtle'}`}>
                  <Icon name={m.icon} />{!compact && <><span className="min-w-0 flex-1 truncate">{m.label}</span></>}
                </Link>);
            })}</div>}
          </div>);
      })}
    </nav>
  );

  const brand = (compact: boolean) => (
    <div className={`flex items-center gap-2.5 pb-3 pt-4 ${compact ? 'justify-center px-2' : 'px-4'}`}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-black p-1.5"><img src="/logo-muvens.svg" alt="Muvens" className="h-full w-full object-contain" /></span>
      {!compact && <div className="leading-tight"><div className="text-sm font-semibold tracking-wide">MUVENS OS</div><div className="text-[11px] text-muted">Muvens Agência</div></div>}
    </div>
  );

  const footer = (compact: boolean) => (
    <div className={`shrink-0 border-t border-line ${compact ? 'p-2' : 'p-3'}`}>
      {!compact && <><div className="truncate text-sm font-medium">{userName}</div><div className="mb-2 text-xs text-muted">{roleLabel}</div></>}
      <form action={signOut}><button className={`btn btn-sm w-full gap-2 ${compact ? '!px-0' : ''}`} title="Sair" aria-label="Sair"><LogOut className="h-4 w-4" strokeWidth={1.7} />{!compact && 'Sair'}</button></form>
      <button type="button" onClick={onToggle} className={`btn btn-sm mt-2 hidden w-full gap-2 lg:flex ${compact ? '!px-0' : ''}`} aria-label={compact ? 'Expandir menu' : 'Recolher menu'} title={compact ? 'Expandir menu' : 'Recolher menu'}>
        {compact ? <PanelLeftOpen className="h-4 w-4" strokeWidth={1.7} /> : <><PanelLeftClose className="h-4 w-4" strokeWidth={1.7} />Recolher menu</>}</button>
    </div>
  );

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-30 flex items-center justify-between border-b border-line bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
        <span className="text-sm font-semibold tracking-wide">MUVENS OS</span>
        <button onClick={() => setOpen(true)} aria-label="Abrir menu" className="btn btn-sm"><Menu className="h-4 w-4" /></button>
      </div>
      <aside className={`fixed inset-y-0 left-0 z-20 hidden flex-col border-r border-line bg-surface transition-[width] lg:flex ${collapsed ? 'w-[68px]' : 'w-60'}`}>{brand(collapsed)}{nav(collapsed)}{footer(collapsed)}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal>
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-surface">
            <button onClick={() => setOpen(false)} aria-label="Fechar menu" className="btn btn-sm absolute right-3 top-3"><X className="h-4 w-4" /></button>
            {brand(false)}{nav(false)}{footer(false)}
          </aside>
        </div>
      )}
    </>
  );
}
