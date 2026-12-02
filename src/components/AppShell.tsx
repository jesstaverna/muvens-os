'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar, type NavItem } from './Sidebar';
import { MobileBottomNav } from './MobileBottomNav';

/** Estrutura do sistema: menu lateral (recolhível, preferência salva) + área de conteúdo. */
export function AppShell({ items, userName, roleLabel, signOut, topBar, children }: { items: NavItem[]; userName: string; roleLabel: string; signOut: () => Promise<void>; topBar: ReactNode; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [isBranchPreview, setIsBranchPreview] = useState(false);
  const pathname = usePathname();
  const isFeedHome = pathname === '/inicio';
  const isProductionWorkspace = pathname === '/projetos' || pathname.startsWith('/projetos/');
  useEffect(() => { try { setCollapsed(localStorage.getItem('muvens-sidebar') === '1'); } catch { /* ignora */ } }, []);
  useEffect(() => { setIsBranchPreview(window.location.hostname.includes('-git-')); }, []);
  const toggle = () => setCollapsed((c) => { try { localStorage.setItem('muvens-sidebar', c ? '0' : '1'); } catch { /* ignora */ } return !c; });
  return (
    <div className="min-h-screen">
      <Sidebar items={items} userName={userName} roleLabel={roleLabel} signOut={signOut} collapsed={collapsed} onToggle={toggle} />
      <div className={`transition-[padding] ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-[278px]'}`}>
        <div className={`${isFeedHome ? 'hidden lg:flex' : 'flex'} items-center justify-end gap-2 px-4 pt-[4.5rem] sm:px-6 lg:px-10 lg:pt-5`}>{topBar}</div>
        {isBranchPreview && <div role="note" className="mx-3 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCEA1E]/30 bg-[#DCEA1E]/10 px-4 py-3 text-xs sm:mx-6 lg:mx-8">
          <p className="leading-5"><strong>Versão de teste.</strong> Aqui alguns módulos e conexões podem estar desatualizados. Seus dados e integrações reais continuam no MUVENS OS principal.</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 font-semibold">
            <a href="https://muvens-os.vercel.app/marketing?brand=muvens" className="underline underline-offset-2 hover:opacity-75">Central de Marketing ↗</a>
            <a href="https://muvens-os.vercel.app/trafego?brand=muvens" className="underline underline-offset-2 hover:opacity-75">Tráfego Pago ↗</a>
          </div>
        </div>}
        <main className={`mx-auto px-3 pb-[calc(100px+env(safe-area-inset-bottom))] sm:px-6 lg:pb-20 ${isFeedHome ? 'max-w-[1320px] pt-[4.65rem] lg:px-8 lg:pt-6' : isProductionWorkspace ? 'max-w-none pt-4 lg:px-7 lg:pt-6 2xl:px-10' : 'max-w-[1400px] pt-4 lg:px-10 lg:pt-6'}`}>
          {children}
        </main>
      </div>
      <MobileBottomNav items={items}/>
    </div>
  );
}
