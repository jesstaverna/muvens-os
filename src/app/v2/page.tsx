import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Building2, CalendarDays, CircleAlert, FolderKanban, Heart, Instagram, LayoutDashboard, LogOut, Megaphone, Settings, TrendingDown, UserPlus, UsersRound, Wallet, Eye, type LucideIcon } from 'lucide-react';
import { requireModule } from '@/lib/session';
import { canAccess } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { ThemeToggle } from '@/components/ThemeToggle';
import { dateBR, dateTimeBR } from '@/lib/format';
import { todayBR } from '@/lib/domain';
import { checkInstagramBrand, getInstagramInsights, getFollowerMovement, getRecentPosts } from '@/lib/instagram/connection';
import { analyticsDays, analyticsWindow, changePercent, rankedPosts } from '@/lib/instagram/analytics-period';
import { getTrafficReport } from '@/lib/meta-ads/traffic-report';
import { getGoogleAdsReport } from '@/lib/google-ads/report';

export const metadata = { title: 'Muvens OS 2.0 — Visão geral' };
export const dynamic = 'force-dynamic';

const BRAND_ID = '7f12f038-a259-4287-b549-5e5e8c7f6ee9'; // Muvens, mesma vinculação do painel Google Ads existente.
const openTasks = ['solicitada','aguardando_cliente','a_fazer','em_andamento','produzido','enviado','ajustes','aprovado'];
const numeric = (v: unknown): number | undefined => {
  if ((typeof v !== 'number' && typeof v !== 'string') || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};
const fmt = (v: unknown) => numeric(v)?.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) ?? '—';
function currency(v: unknown, code: string | null | undefined) {
  const n = numeric(v);
  if (n === undefined || !code || !/^[A-Z]{3}$/.test(code)) return '—';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: code }).format(n);
}
const safely = async <T,>(promise: Promise<T>): Promise<T | null> => {
  try { return await promise; } catch { return null; }
};

async function signOut() {
  'use server';
  await (await createClient()).auth.signOut();
  redirect('/login');
}

function Tile({ label, value, note, icon: Icon, delta, lowerIsBetter=false }: { label: string; value: string; note: string; icon: LucideIcon; delta?: number; lowerIsBetter?: boolean }) {
  return <div className="min-w-0 rounded-xl border border-line bg-surface p-4 sm:p-5">
    <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted">
      <span>{label}</span><Icon className="h-5 w-5 shrink-0 text-muted" strokeWidth={1.6}/>
    </div>
    <div className="mt-3 break-words text-[26px] font-semibold leading-none tracking-[-0.045em] tabular-nums sm:text-[31px]">{value}</div>
    {delta !== undefined && <div className={'mt-2 flex items-center gap-1 text-xs font-medium ' + (delta===0?'text-muted':(lowerIsBetter?delta>0:delta<0)?'text-danger':'text-ok')}>
      {delta < 0 ? <ArrowDownRight size={15}/> : delta > 0 ? <ArrowUpRight size={15}/> : null}
      {delta.toLocaleString('pt-BR', { maximumFractionDigits: 1, signDisplay: 'always' })}% em relação ao período anterior
    </div>}
    <p className="mt-2 text-xs leading-5 text-muted">{note}</p>
  </div>;
}

function SectionHead({ title, note, href }: { title: string; note?: string; href?: string }) {
  return <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
    <div><h2 className="text-lg font-semibold tracking-tight">{title}</h2>{note && <p className="mt-0.5 text-xs text-muted">{note}</p>}</div>
    {href && <Link href={href} className="flex items-center gap-1 text-xs font-medium text-muted hover:text-fg">Ver detalhes <ArrowRight size={14}/></Link>}
  </div>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line p-5 text-sm text-muted">{children}</div>;
}

export default async function MuvensV2({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { supabase, profile } = await requireModule('dashboard');
  const sp = await searchParams;
  const days = analyticsDays(sp.days);
  const { since, until } = analyticsWindow(days);
  const prev = analyticsWindow(days, 1);
  const today = todayBR();
  const admin = profile.role === 'admin';
  const crm = canAccess(profile.role, 'crm');
  const finances = canAccess(profile.role, 'financeiro');
  const social = canAccess(profile.role, 'marketing');
  // Reaproveita a restrição do Tráfego Pago atual: contas internas visíveis só para admin.
  const ads = admin;
  const username = profile.full_name?.trim().split(/\s+/)[0] || 'equipe';

  const nav = [
    { label: 'Visão geral', href: '/v2', icon: LayoutDashboard, show: true, active: true },
    { label: 'Comercial', href: crm ? '/crm' : '/propostas', icon: UsersRound, show: crm || canAccess(profile.role,'propostas') },
    { label: 'Clientes', href: '/clientes', icon: Building2, show: canAccess(profile.role,'clientes') },
    { label: 'Projetos', href: '/projetos', icon: FolderKanban, show: canAccess(profile.role,'projetos') },
    { label: 'Marketing', href: social ? '/marketing?brand=muvens' : '/trafego?brand=muvens', icon: Megaphone, show: social || canAccess(profile.role,'trafego') },
    { label: 'Financeiro', href: '/financeiro', icon: Wallet, show: finances },
    { label: 'Configurações', href: '/configuracoes', icon: Settings, show: canAccess(profile.role,'configuracoes') },
  ].filter(item => item.show);

  const [account, meta, google, active, late, pending, snapshot] = await Promise.all([
    social ? safely(checkInstagramBrand('muvens')) : null,
    ads ? safely(getTrafficReport('muvens', days === 7 ? '7' : days === 14 ? '14' : '28')) : null,
    ads ? safely(getGoogleAdsReport(supabase,{brandId:BRAND_ID,from:since,to:until,prevFrom:prev.since,prevTo:prev.until})) : null,
    supabase.from('projects').select('id',{ count:'exact', head:true }).eq('status','em_andamento'),
    supabase.from('tasks').select('id',{ count:'exact', head:true }).lt('due_on',today).in('status',openTasks),
    supabase.from('tasks').select('id',{ count:'exact', head:true }).eq('status','solicitada').eq('origin','cliente'),
    crm || finances ? supabase.rpc('dashboard_metrics',{p_from:since,p_to:until,p_client:null}) : null,
  ]);
  const [current, previous, posts, followers, previousFollowers] = account?.status === 'connected' ? await Promise.all([
    safely(getInstagramInsights('muvens',days,0,account)),
    safely(getInstagramInsights('muvens',days,1,account)),
    safely(getRecentPosts('muvens')),
    safely(getFollowerMovement('muvens',days,0,account)),
    safely(getFollowerMovement('muvens',days,1,account)),
  ]) : [null,null,null,null,null];
  const notable = rankedPosts((posts?.posts ?? []).filter(p => p.timestamp.slice(0,10)>=since && p.timestamp.slice(0,10)<=until)).slice(0,3);
  const measures = snapshot && !snapshot.error && snapshot.data ? snapshot.data as Record<string,unknown> : null;
  const activeCount = active.error ? undefined : active.count;
  const lateCount = late.error ? undefined : late.count;
  const pendingCount = pending.error ? undefined : pending.count;
  const metaSpend = meta?.state === 'connected' ? meta.total?.spend : undefined;
  const googleSpend = google?.state === 'ready' ? google.total?.spend : undefined;
  const metaCurrency=meta?.account?.currency;
  const googleCurrency=google?.currency;
  const metaAligned=meta?.range?.since===since && meta?.range?.until===until;
  const totalSpend=metaAligned && metaSpend != null && googleSpend != null && metaCurrency && metaCurrency===googleCurrency ? metaSpend+googleSpend : undefined;

  return <div className="min-h-screen bg-bg">
    <aside className="border-b border-line bg-surface px-4 py-4 lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[236px] lg:flex-col lg:border-b-0 lg:border-r lg:px-4 lg:py-7">
      <div className="mb-4 flex items-center justify-between gap-3 lg:mb-9 lg:px-2">
        <Link href="/v2" className="flex items-center gap-2 text-xl font-bold tracking-[-0.07em]"><span className="h-3 w-3 rounded-sm bg-lime" aria-hidden/> MUVENS<span className="font-medium tracking-[-.02em]">OS</span></Link>
        <div className="lg:hidden"><ThemeToggle/></div>
      </div>
      <nav aria-label="Menu principal" className="flex flex-wrap gap-1 lg:flex-col lg:gap-1.5">
        {nav.map(item => <Link key={item.href} href={item.href} aria-current={item.active ? 'page' : undefined} className={'flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium transition-colors lg:gap-3 lg:text-sm ' + (item.active ? 'bg-lime text-black' : 'text-muted hover:bg-subtle hover:text-fg')}><item.icon size={18} strokeWidth={1.7}/>{item.label}</Link>)}
      </nav>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 lg:mt-auto lg:flex-col lg:items-stretch lg:gap-3 lg:px-2">
        <Link href="/dashboard" className="text-xs text-muted hover:text-fg">Versão anterior <ArrowRight className="inline" size={12}/></Link>
        <form action={signOut}><button type="submit" className="flex items-center gap-2 text-xs text-muted hover:text-fg"><LogOut size={14}/> Sair</button></form>
      </div>
    </aside>

    <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-7 lg:ml-[236px] lg:px-10 lg:py-9">
      <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-medium text-muted">{dateBR(today)} · Muvens Agência</p><h1 className="mt-1 text-[30px] font-semibold tracking-[-.045em] sm:text-[36px]">Olá, {username}.</h1><p className="mt-1 text-sm text-muted">Visão geral da agência</p></div>
        <div className="flex items-center gap-2">
          <nav aria-label="Período dos indicadores" className="flex rounded-lg border border-line bg-surface p-1">{([7,14,28] as const).map(n => <Link key={n} href={'/v2?days='+n} aria-current={n===days?'true':undefined} className={'rounded-md px-3 py-2 text-xs font-medium '+(n===days?'bg-fg text-bg':'text-muted hover:bg-subtle')}>{n} dias</Link>)}</nav>
          <div className="hidden lg:block"><ThemeToggle/></div>
        </div>
      </header>

      {social && <section className="mb-7">
        <SectionHead title="Redes sociais" note={'Instagram · @muvens_ag · '+dateBR(since)+' a '+dateBR(until)} href={'/marketing?brand=muvens&tab=analytics&days='+days}/>
        <p className="mb-3 text-xs text-muted">Os dados da Meta podem levar até 48 horas para atualizar.</p>
        {account?.status !== 'connected' && <div className="mb-3 flex gap-2 rounded-lg border border-line bg-surface p-3 text-xs text-muted"><CircleAlert size={16} className="shrink-0"/> Não foi possível consultar a conta do Instagram neste ambiente.</div>}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
          <Tile label="Seguidores" value={fmt(account?.profile?.followers_count)} note="Total atual do perfil" icon={UsersRound}/>
          <Tile label="Seguidores ganhos" value={fmt(followers?.follows)} note={followers?.follows===undefined?'Dado não retornado':'Ganhos no período'} icon={UserPlus} delta={changePercent(followers?.follows,previousFollowers?.follows)}/>
          <Tile label="Seguidores perdidos" value={fmt(followers?.unfollows)} note={followers?.unfollows===undefined?'Dado não retornado':'Inclui contas que saíram do Instagram'} icon={TrendingDown} delta={changePercent(followers?.unfollows,previousFollowers?.unfollows)} lowerIsBetter/>
          <Tile label="Saldo de seguidores" value={followers?.net===undefined?'—':followers.net.toLocaleString('pt-BR',{signDisplay:'exceptZero'})} note="Ganhos menos perdas registradas" icon={UsersRound}/>
          <Tile label="Alcance" value={fmt(current?.reach)} note={current?.reach===undefined?'Dado não retornado':'Contas alcançadas no período'} icon={Eye} delta={changePercent(current?.reach,previous?.reach)}/>
          <Tile label="Interações" value={fmt(current?.interactions)} note={current?.interactions===undefined?'Dado não retornado':'Total de interações no período'} icon={Heart} delta={changePercent(current?.interactions,previous?.interactions)}/>
        </div>
      </section>}

      {ads && <section className="mb-7">
        <SectionHead title="Tráfego pago" note={'Investimento no período de '+dateBR(since)+' a '+dateBR(until)} href="/trafego?brand=muvens"/>
        <div className="grid gap-3 sm:grid-cols-3">
          <Tile label="Investimento informado" value={currency(totalSpend,metaCurrency)} note={totalSpend===undefined?'Aguardando dados comparáveis das duas plataformas':'Soma dos valores informados pelas plataformas'} icon={Wallet}/>
          <Tile label="Meta Ads" value={currency(metaSpend,metaCurrency)} note={metaSpend===undefined?'Investimento não disponível':meta?.range?'Período: '+dateBR(meta.range.since)+' a '+dateBR(meta.range.until):'Dados da conta Meta'} icon={Megaphone}/>
          <Tile label="Google Ads" value={currency(googleSpend,googleCurrency)} note={googleSpend===undefined?'Investimento não disponível':google?.lastSyncedAt?'Sincronizado em '+dateTimeBR(google.lastSyncedAt):'Dados sincronizados do Google Ads'} icon={Megaphone}/>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link className="btn btn-sm" href="/marketing?brand=muvens&tab=google-ads">Google Ads <ArrowRight size={14}/></Link>
          <Link className="btn btn-sm" href="/trafego?brand=muvens">Meta Ads <ArrowRight size={14}/></Link>
        </div>
      </section>}

      <div className={'grid items-start gap-5 '+(social?'xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]':'')}>
        {social && <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <SectionHead title="Conteúdos em destaque" note="Curtidas + comentários acumulados, entre até 12 posts recentes publicados no período." href={'/marketing?brand=muvens&tab=analytics&days='+days}/>
          {notable.length === 0 ? <Empty>{posts?.error || 'Não há publicações com métricas disponíveis para este período.'}</Empty> : <div className="divide-y divide-line">{notable.map(post => <div key={post.id} className="flex items-center gap-3 py-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-subtle">{post.thumbnail?<img className="h-full w-full object-cover" src={post.thumbnail} alt="" referrerPolicy="no-referrer"/>:<Instagram size={18} className="text-muted"/>}</div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{post.caption || 'Publicação do Instagram'}</p><p className="mt-1 text-xs text-muted">{dateBR(post.timestamp.slice(0,10))} · {fmt(post.likes)} curtidas · {fmt(post.comments)} comentários</p></div>
            {post.url&&<a className="shrink-0 text-xs font-medium text-muted hover:text-fg" href={post.url} target="_blank" rel="noreferrer">Abrir <ArrowRight className="inline" size={12}/></a>}
          </div>)}</div>}
        </section>}

        <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <SectionHead title="Atenção hoje" note="Operação da agência" href="/projetos"/>
          <div className="divide-y divide-line">
            {social && followers?.unfollows!==undefined && previousFollowers?.unfollows!==undefined && followers.unfollows>previousFollowers.unfollows && <div className="flex items-center gap-3 py-3 text-sm"><TrendingDown size={18} className="text-danger shrink-0"/><span className="flex-1">Perdas de seguidores subiram de {fmt(previousFollowers.unfollows)} para {fmt(followers.unfollows)} no período.</span></div>}
            {[
              {label:'Prazos vencidos',count:lateCount,href:'/projetos?view=lista',icon:CalendarDays,alert:true},
              {label:'Solicitações de clientes',count:pendingCount,href:'/projetos?view=kanban',icon:CircleAlert,alert:true},
              {label:'Projetos em andamento',count:activeCount,href:'/projetos?view=projetos',icon:FolderKanban,alert:false},
            ].map(item=><Link key={item.label} href={item.href} className="flex items-center gap-3 py-3 text-sm hover:text-muted"><item.icon size={18} className={item.alert&&item.count&&item.count>0?'text-warn':'text-muted'}/><span className="flex-1">{item.label}</span><strong className="tabular-nums">{fmt(item.count)}</strong><ArrowRight size={14} className="text-muted"/></Link>)}
            {social && current?.reach !== undefined && previous?.reach !== undefined && current.reach < previous.reach && <Link className="flex items-center gap-3 py-3 text-sm" href={'/marketing?brand=muvens&tab=analytics&days='+days}><TrendingDown size={18} className="text-danger"/><span className="flex-1">Alcance menor que no período anterior</span><ArrowRight size={14}/></Link>}
          </div>
        </section>
      </div>

      {(crm || finances) && <section className="mt-7">
        <SectionHead title="Resultados da agência" note={'Período: '+dateBR(since)+' a '+dateBR(until)}/>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {crm && <Tile label="Leads recebidos" value={fmt(measures?.leads_received)} note="Todos os leads do CRM no período" icon={UsersRound}/>}
          {crm && <Tile label="Propostas enviadas" value={fmt(measures?.proposals_sent)} note="Propostas no período" icon={ArrowUpRight}/>}
          {finances && <Tile label="Recebimentos" value={currency(measures?.received,'BRL')} note="Valores recebidos no período" icon={Wallet}/>}
          {finances && <Tile label="Despesas pagas" value={currency(measures?.expenses_paid,'BRL')} note="Valores pagos no período" icon={Wallet}/>}
        </div>
      </section>}
      <p className="mt-8 border-t border-line pt-4 text-xs text-muted">— indica informação indisponível, nunca zero estimado. A navegação desta versão inicial abre os módulos existentes; nenhuma configuração ou campanha é alterada.</p>
    </main>
  </div>;
}
