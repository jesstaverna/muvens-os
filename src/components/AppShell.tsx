'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Sidebar, type NavItem } from './Sidebar';
import { MobileBottomNav } from './MobileBottomNav';
import { SectionTabs } from './SectionTabs';
import { TaskOverlayWorkspace } from '@/app/(app)/projetos/TaskOverlayWorkspace';
import { usePathname } from 'next/navigation';

/** Estrutura do sistema: menu lateral da 2.0 (recolhível, preferência salva) + abas da área + conteúdo. */
export function AppShell({ items, userName, roleLabel, signOut, topBar, children }: { items: NavItem[]; userName: string; roleLabel: string; signOut: () => Promise<void>; topBar: ReactNode; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [taskOverlay, setTaskOverlay] = useState(false);
  const pathname = usePathname();
  const isHome = pathname === '/dashboard' || pathname === '/v2';
  const isCRM = pathname === '/crm' || pathname.startsWith('/crm/');
  const wideWorkspace = isCRM || pathname === '/projetos' || pathname === '/projetos/conteudos';
  useEffect(() => { setTaskOverlay(new URLSearchParams(window.location.search).get('taskOverlay') === '1'); }, [pathname]);
  useEffect(() => { try { setCollapsed(localStorage.getItem('muvens-sidebar') === '1'); } catch { /* ignora */ } }, []);
  const toggle = () => setCollapsed((c) => { try { localStorage.setItem('muvens-sidebar', c ? '0' : '1'); } catch { /* ignora */ } return !c; });
  if (taskOverlay) return <main className="min-h-screen bg-bg px-4 py-4 sm:px-6 sm:py-6" aria-label="Detalhes da tarefa">{children}</main>;
  return (
    <TaskOverlayWorkspace modal={null}>
    <div className="min-h-screen">
      <Sidebar items={items} userName={userName} roleLabel={roleLabel} signOut={signOut} collapsed={collapsed} onToggle={toggle} />
      <div className={`transition-[padding] ${collapsed ? 'lg:pl-[68px]' : 'lg:pl-64'}`}>
        <div className={`${isHome ? 'hidden lg:flex' : 'flex'} items-center justify-end gap-2 px-4 pt-[4.5rem] sm:px-6 ${wideWorkspace ? 'lg:px-5 lg:pt-3' : 'lg:px-10 lg:pt-5'}`}>{topBar}</div>
        <main className={`mx-auto min-w-0 px-3 pb-[calc(100px+env(safe-area-inset-bottom))] sm:px-6 ${wideWorkspace?'max-w-none lg:px-5 lg:pb-4 pt-3 lg:pt-3':`max-w-[1400px] lg:px-10 lg:pb-20 ${isHome ? 'pt-[4.75rem] lg:pt-6' : 'pt-4 lg:pt-6'}`}`}>
          <SectionTabs items={items} />
          {children}
        </main>
      </div>
      <MobileBottomNav items={items} />
    </div>
    </TaskOverlayWorkspace>
  );
}
