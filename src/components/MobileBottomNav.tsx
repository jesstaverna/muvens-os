'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, FolderKanban, House, Menu, UsersRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { NavItem } from './Sidebar';

/**
 * Navegação mobile permanente, inspirada na praticidade de um feed.
 * Respeita os módulos permitidos ao usuário; o restante continua no menu completo.
 */
export function MobileBottomNav({items}:{items:NavItem[]}) {
  const pathname=usePathname();
  const find=(key:string)=>items.find(item=>item.key===key);
  const links:Array<{key:string;label:string;href:string;Icon:LucideIcon}>=[];
  const push=(key:string,label:string,Icon:LucideIcon)=>{
    const item=find(key);
    if(item&&!links.some(link=>link.href===item.href))links.push({key,label,href:item.href,Icon});
  };
  push('dashboard','Início',House);
  push('projetos','Tarefas',FolderKanban);
  if(find('crm'))push('crm','CRM',UsersRound);
  else push('clientes','Clientes',UsersRound);
  push('calendario','Agenda',CalendarDays);

  const openMore=()=>window.dispatchEvent(new Event('muvens:open-menu'));
  return <nav aria-label="Navegação rápida" className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0C0E0D]/[.98] pb-[env(safe-area-inset-bottom)] text-white shadow-[0_-12px_35px_rgba(0,0,0,.16)] backdrop-blur-xl lg:hidden">
    <div className="mx-auto flex h-[66px] max-w-[550px] items-stretch justify-around px-1">
      {links.map(link=>{
        const active=pathname===link.href||
          (link.href!=='/inicio'&&pathname.startsWith(link.href+'/'))||
          (link.key==='dashboard'&&pathname==='/dashboard');
        return <Link key={link.key} href={link.href} aria-current={active?'page':undefined}
          className={'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#DCEA1E] '+
            (active?'text-[#DCEA1E]':'text-white/55 hover:text-white')}>
          {active&&<span aria-hidden className="absolute inset-x-[30%] top-0 h-[3px] rounded-b bg-[#DCEA1E]"/>}
          <link.Icon aria-hidden className="h-[20px] w-[20px]" strokeWidth={active?2.3:1.7}/>
          <span className="truncate">{link.label}</span>
        </Link>;
      })}
      <button type="button" onClick={openMore} aria-label="Abrir todos os módulos"
        className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium text-white/55 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#DCEA1E]">
        <Menu aria-hidden className="h-[20px] w-[20px]" strokeWidth={1.7}/>
        <span>Mais</span>
      </button>
    </div>
  </nav>;
}
