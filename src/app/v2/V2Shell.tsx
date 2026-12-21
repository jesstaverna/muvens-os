import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Building2, FolderKanban, LayoutDashboard, LogOut, Megaphone, Settings, UsersRound, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { canAccess } from '@/lib/permissions';
import type { Profile } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { ThemeToggle } from '@/components/ThemeToggle';

async function signOut() {
  'use server';
  await (await createClient()).auth.signOut();
  redirect('/login');
}

export function V2Shell({profile,active,children}:{profile:Profile;active:'overview'|'commercial';children:ReactNode}){
  const crm=canAccess(profile.role,'crm'),social=canAccess(profile.role,'marketing');
  const nav=[
    {key:'overview',label:'Visão geral',href:'/v2',icon:LayoutDashboard,show:true},
    {key:'commercial',label:'Comercial',href:crm?'/v2/comercial':'/propostas',icon:UsersRound,show:crm||canAccess(profile.role,'propostas')},
    {key:'clients',label:'Clientes',href:'/clientes',icon:Building2,show:canAccess(profile.role,'clientes')},
    {key:'projects',label:'Projetos',href:'/projetos',icon:FolderKanban,show:canAccess(profile.role,'projetos')},
    {key:'marketing',label:'Marketing',href:social?'/marketing?brand=muvens':'/trafego?brand=muvens',icon:Megaphone,show:social||canAccess(profile.role,'trafego')},
    {key:'finance',label:'Financeiro',href:'/financeiro',icon:Wallet,show:canAccess(profile.role,'financeiro')},
    {key:'settings',label:'Configurações',href:'/configuracoes',icon:Settings,show:canAccess(profile.role,'configuracoes')},
  ].filter(item=>item.show);
  return <div className="min-h-screen bg-bg">
    <aside className="border-b border-line bg-surface px-4 py-4 lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[236px] lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r lg:px-4 lg:py-7">
      <div className="mb-4 flex items-center justify-between gap-3 lg:mb-9 lg:px-2">
        <Link href="/v2" className="flex items-center gap-2 text-xl font-bold tracking-[-0.07em]"><span className="h-3 w-3 rounded-sm bg-lime" aria-hidden/> MUVENS<span className="font-medium tracking-[-.02em]">OS</span></Link>
        <div className="lg:hidden"><ThemeToggle/></div>
      </div>
      <nav aria-label="Menu principal" className="flex flex-wrap gap-1 lg:flex-col lg:gap-1.5">
        {nav.map(item=><Link key={item.key} href={item.href} aria-current={item.key===active?'page':undefined} className={'flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium transition-colors lg:gap-3 lg:text-sm '+(item.key===active?'bg-lime text-black':'text-muted hover:bg-subtle hover:text-fg')}><item.icon size={18} strokeWidth={1.7}/>{item.label}</Link>)}
      </nav>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 lg:mt-auto lg:flex-col lg:items-stretch lg:gap-3 lg:px-2">
        <Link href="/dashboard" className="text-xs text-muted hover:text-fg">Versão anterior <ArrowRight className="inline" size={12}/></Link>
        <div className="hidden lg:block"><ThemeToggle/></div>
        <form action={signOut}><button type="submit" className="flex items-center gap-2 text-xs text-muted hover:text-fg"><LogOut size={14}/> Sair</button></form>
      </div>
    </aside>
    <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-7 lg:ml-[236px] lg:px-10 lg:py-9">{children}</main>
  </div>;
}
