'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { SECTION_ICONS, type NavItem } from './Sidebar';
import { v2ActiveSection, v2Sections } from '@/lib/navigation-v2';

/**
 * Barra fixa do celular na 2.0: Início, Comercial, Projetos e Marketing.
 * Respeita as permissões; Clientes, Financeiro e Configurações ficam em "Mais".
 */
export function MobileBottomNav({items}:{items:NavItem[]}) {
  const pathname=usePathname();
  const sections=v2Sections(items);
  const current=v2ActiveSection(sections,pathname);
  const links=(['visao-geral','comercial','projetos','marketing'] as const)
    .flatMap(key=>{const s=sections.find(section=>section.key===key);return s?[{key:s.key,label:s.label==='Visão geral'?'Início':s.label,href:s.href,Icon:SECTION_ICONS[s.key]}]:[];});

  const openMore=()=>window.dispatchEvent(new Event('muvens:open-menu'));
  return <nav aria-label="Navegação rápida" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] text-fg shadow-[0_-12px_35px_rgba(0,0,0,.16)] backdrop-blur-xl lg:hidden">
    <div className="mx-auto flex h-[66px] max-w-[550px] items-stretch justify-around px-1">
      {links.map(link=>{
        const active=current?.key===link.key;
        return <Link key={link.key} href={link.href} aria-current={active?'page':undefined}
          className={'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime '+
            (active?'text-fg':'text-muted hover:text-fg')}>
          {active&&<span aria-hidden className="absolute inset-x-[30%] top-0 h-[3px] rounded-b bg-lime"/>}
          <link.Icon aria-hidden className="h-[20px] w-[20px]" strokeWidth={active?2.3:1.7}/>
          <span className="truncate">{link.label}</span>
        </Link>;
      })}
      <button type="button" onClick={openMore} aria-label="Abrir todos os módulos"
        className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium text-muted transition hover:text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime">
        <Menu aria-hidden className="h-[20px] w-[20px]" strokeWidth={1.7}/>
        <span>Mais</span>
      </button>
    </div>
  </nav>;
}
