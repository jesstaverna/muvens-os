import Link from 'next/link';
import { ArrowRight, CalendarClock, CheckCircle2, CircleAlert, Eye, FolderKanban, Heart, Inbox, Instagram, Megaphone, UsersRound, type LucideIcon } from 'lucide-react';
import { requireModule } from '@/lib/session';
import { canAccess } from '@/lib/permissions';
import { dateBR, dateTimeBR } from '@/lib/format';
import { todayBR } from '@/lib/domain';
import { checkInstagramBrand, getInstagramInsights, getRecentPosts } from '@/lib/instagram/connection';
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
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: code, maximumFractionDigits: 0 }).format(n);
}
const safely = async <T,>(promise: Promise<T>): Promise<T | null> => {
  try { return await promise; } catch { return null; }
};
const pct = (part: number | undefined, whole: number | undefined) => (part === undefined || !whole ? 0 : Math.max(0, Math.min(100, (part / whole) * 100)));

/* ---------- Peças visuais simples (sem biblioteca de gráficos) ---------- */

function SectionHead({ title, note, href }: { title: string; note?: string; href?: string }) {
  return <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
    <div><h2 className="text-lg font-semibold tracking-tight">{title}</h2>{note && <p className="mt-0.5 text-xs text-muted">{note}</p>}</div>
    {href && <Link href={href} className="flex items-center gap-1 text-xs font-medium text-muted hover:text-fg">Ver detalhes <ArrowRight size={14}/></Link>}
  </div>;
}

/** Card de atenção: verde quando está em dia, amarelo quando pede ação. */
function AttentionCard({ label, count, href, icon: Icon, calm, action }: { label: string; count: number | undefined; href: string; icon: LucideIcon; calm: string; action: string }) {
  const unknown = count === undefined;
  const alert = !unknown && count > 0;
  return <Link href={href} className={'group flex min-w-0 items-center gap-4 rounded-2xl border p-4 transition-colors sm:p-5 ' + (alert ? 'border-warn/40 bg-warn/10 hover:bg-warn/15' : 'border-line bg-surface hover:bg-subtle')}>
    <span className={'grid h-12 w-12 shrink-0 place-items-center rounded-xl ' + (alert ? 'bg-warn/20 text-warn' : unknown ? 'bg-subtle text-muted' : 'bg-ok/15 text-ok')}>
      {alert || unknown ? <Icon size={22} strokeWidth={1.8}/> : <CheckCircle2 size={22} strokeWidth={1.8}/>}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-[13px] text-muted">{label}</span>
      <span className="mt-0.5 flex items-baseline gap-2">
        <strong className="text-[28px] font-semibold leading-none tracking-[-0.04em] tabular-nums">{fmt(count)}</strong>
        <span className={'truncate text-xs font-medium ' + (alert ? 'text-warn' : 'text-muted')}>{unknown ? 'Sem dado' : alert ? action : calm}</span>
      </span>
    </span>
    <ArrowRight size={16} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5"/>
  </Link>;
}

/** Duas barras: período atual (lima) contra o anterior (cinza). */
function CompareTile({ label, icon: Icon, current, previous, days }: { label: string; icon: LucideIcon; current: number | undefined; previous: number | undefined; days: number }) {
  const max = Math.max(current ?? 0, previous ?? 0);
  const delta = changePercent(current, previous);
  return <div className="min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-5">
    <div className="flex items-center justify-between gap-2 text-[13px] text-muted"><span>{label}</span><Icon size={18} strokeWidth={1.6}/></div>
    <div className="mt-2 flex items-baseline gap-2">
      <strong className="text-[28px] font-semibold leading-none tracking-[-0.04em] tabular-nums">{fmt(current)}</strong>
      {delta !== undefined && <span className={'rounded-full px-2 py-0.5 text-[11px] font-semibold ' + (delta < 0 ? 'bg-danger/10 text-danger' : delta > 0 ? 'bg-ok/15 text-ok' : 'bg-subtle text-muted')}>
        {delta > 0 ? '▲' : delta < 0 ? '▼' : ''} {Math.abs(delta).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%
      </span>}
    </div>
    <div className="mt-4 space-y-2 text-[11px] text-muted" aria-hidden={current === undefined}>
      <div className="flex items-center gap-2"><span className="w-20 shrink-0">Últimos {days} dias</span><span className="h-2.5 flex-1 overflow-hidden rounded-full bg-subtle"><span className="block h-full rounded-full bg-lime" style={{ width: pct(current, max) + '%' }}/></span></div>
      <div className="flex items-center gap-2"><span className="w-20 shrink-0">Período anterior</span><span className="h-2.5 flex-1 overflow-hidden rounded-full bg-subtle"><span className="block h-full rounded-full bg-muted/40" style={{ width: pct(previous, max) + '%' }}/></span></div>
    </div>
  </div>;
}

function NumberTile({ label, value, note, icon: Icon }: { label: string; value: string; note: string; icon: LucideIcon }) {
  return <div className="min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-5">
    <div className="flex items-center justify-between gap-2 text-[13px] text-muted"><span>{label}</span><Icon size={18} strokeWidth={1.6}/></div>
    <strong className="mt-2 block text-[28px] font-semibold leading-none tracking-[-0.04em] tabular-nums">{value}</strong>
    <p className="mt-3 text-xs leading-5 text-muted">{note}</p>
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

  const [account, meta, google, active, late, pending, snapshot] = await Promise.all([
    social ? safely(checkInstagramBrand('muvens')) : null,
    ads ? safely(getTrafficReport('muvens', days === 7 ? '7' : days === 14 ? '14' : '28')) : null,
    ads ? safely(getGoogleAdsReport(supabase,{brandId:BRAND_ID,from:since,to:until,prevFrom:prev.since,prevTo:prev.until})) : null,
    supabase.from('projects').select('id',{ count:'exact', head:true }).eq('status','em_andamento'),
    supabase.from('tasks').select('id',{ count:'exact', head:true }).lt('due_on',today).in('status',openTasks),
    supabase.from('tasks').select('id',{ count:'exact', head:true }).eq('status','solicitada').eq('origin','cliente'),
    crm || finances ? supabase.rpc('dashboard_metrics',{p_from:since,p_to:until,p_client:null}) : null,
  ]);
  const [current, previous, posts] = account?.status === 'connected' ? await Promise.all([
    safely(getInstagramInsights('muvens',days,0,account)),
    safely(getInstagramInsights('muvens',days,1,account)),
    safely(getRecentPosts('muvens')),
  ]) : [null,null,null];
  const notable = rankedPosts((posts?.posts ?? []).filter(p => p.timestamp.slice(0,10)>=since && p.timestamp.slice(0,10)<=until)).slice(0,3);
  const topScore = Math.max(1, ...notable.map(p => (p.likes ?? 0) + (p.comments ?? 0)));
  const measures = snapshot && !snapshot.error && snapshot.data ? snapshot.data as Record<string,unknown> : null;
  const activeCount = active.error ? undefined : active.count ?? undefined;
  const lateCount = late.error ? undefined : late.count ?? undefined;
  const pendingCount = pending.error ? undefined : pending.count ?? undefined;
  const metaSpend = meta?.state === 'connected' ? meta.total?.spend ?? undefined : undefined;
  const googleSpend = google?.state === 'ready' ? google.total?.spend ?? undefined : undefined;
  const metaCurrency = meta?.account?.currency;
  const googleCurrency = google?.currency;
  const metaAligned = meta?.range?.since===since && meta?.range?.until===until;
  const totalSpend = metaAligned && metaSpend != null && googleSpend != null && metaCurrency && metaCurrency===googleCurrency ? metaSpend+googleSpend : undefined;
  const leads = numeric(measures?.leads_received);
  const proposals = numeric(measures?.proposals_sent);
  const received = numeric(measures?.received);
  const paid = numeric(measures?.expenses_paid);
  const moneyMax = Math.max(received ?? 0, paid ?? 0);
  const balance = received !== undefined && paid !== undefined ? received - paid : undefined;

  return <div>
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-medium text-muted">{dateBR(today)} · Muvens Agência</p>
        <h1 className="mt-1 text-[30px] font-semibold tracking-[-.045em] sm:text-[36px]">Olá, {username}.</h1>
        <p className="mt-1 text-sm text-muted">Aqui está o que importa na agência agora.</p>
      </div>
      <nav aria-label="Período dos indicadores" className="flex rounded-xl border border-line bg-surface p-1">
        {([7,14,28] as const).map(n => <Link key={n} href={'/v2?days='+n} aria-current={n===days?'true':undefined} className={'rounded-lg px-3 py-2 text-xs font-medium '+(n===days?'bg-fg text-bg':'text-muted hover:bg-subtle')}>{n} dias</Link>)}
      </nav>
    </header>

    {/* 1. O que pede ação hoje vem primeiro. */}
    <section className="mb-8" aria-labelledby="atencao">
      <h2 id="atencao" className="mb-3 text-lg font-semibold tracking-tight">Atenção hoje</h2>
      <div className="grid gap-3 md:grid-cols-3">
        <AttentionCard label="Tarefas com prazo vencido" count={lateCount} href="/projetos?view=lista" icon={CalendarClock} calm="Tudo em dia" action="Resolver hoje"/>
        <AttentionCard label="Pedidos de clientes" count={pendingCount} href="/projetos?view=kanban" icon={Inbox} calm="Nenhum aguardando" action="Responder"/>
        <Link href="/projetos?view=projetos" className="group flex min-w-0 items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition-colors hover:bg-subtle sm:p-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-lime/25 text-fg"><FolderKanban size={22} strokeWidth={1.8}/></span>
          <span className="min-w-0 flex-1"><span className="block text-[13px] text-muted">Projetos em andamento</span><strong className="mt-0.5 block text-[28px] font-semibold leading-none tracking-[-0.04em] tabular-nums">{fmt(activeCount)}</strong></span>
          <ArrowRight size={16} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5"/>
        </Link>
      </div>
    </section>

    {/* 2. Resultados: funil simples e dinheiro em barras. */}
    {(crm || finances) && <section className="mb-8">
      <SectionHead title="Resultados da agência" note={dateBR(since)+' a '+dateBR(until)}/>
      <div className={'grid gap-3 '+(crm && finances ? 'lg:grid-cols-2' : '')}>
        {crm && <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="mb-4 flex items-center justify-between text-[13px] text-muted"><span>Do lead à proposta</span><Link href="/crm" className="text-xs font-medium hover:text-fg">Abrir funil <ArrowRight className="inline" size={12}/></Link></div>
          {[{ label: 'Leads recebidos', value: leads, tone: 'bg-lime' }, { label: 'Propostas enviadas', value: proposals, tone: 'bg-fg' }].map(row => <div key={row.label} className="mb-3 last:mb-0">
            <div className="mb-1 flex justify-between text-sm"><span>{row.label}</span><strong className="tabular-nums">{fmt(row.value)}</strong></div>
            <div className="h-3 overflow-hidden rounded-full bg-subtle"><div className={'h-full rounded-full '+row.tone} style={{ width: pct(row.value, Math.max(leads ?? 0, proposals ?? 0)) + '%' }}/></div>
          </div>)}
          <p className="mt-3 text-xs text-muted">{leads && proposals !== undefined ? `${Math.round((proposals / leads) * 100)}% dos leads viraram proposta no período.` : 'A taxa aparece quando houver leads no período.'}</p>
        </div>}
        {finances && <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="mb-4 flex items-center justify-between text-[13px] text-muted"><span>Entrou e saiu</span><Link href="/financeiro" className="text-xs font-medium hover:text-fg">Abrir financeiro <ArrowRight className="inline" size={12}/></Link></div>
          {[{ label: 'Recebido', value: received, tone: 'bg-ok' }, { label: 'Pago', value: paid, tone: 'bg-danger/70' }].map(row => <div key={row.label} className="mb-3 last:mb-0">
            <div className="mb-1 flex justify-between text-sm"><span>{row.label}</span><strong className="tabular-nums">{currency(row.value,'BRL')}</strong></div>
            <div className="h-3 overflow-hidden rounded-full bg-subtle"><div className={'h-full rounded-full '+row.tone} style={{ width: pct(row.value, moneyMax) + '%' }}/></div>
          </div>)}
          <p className="mt-3 text-xs text-muted">Saldo do período: <strong className={balance !== undefined && balance < 0 ? 'text-danger' : 'text-fg'}>{currency(balance,'BRL')}</strong></p>
        </div>}
      </div>
    </section>}

    {/* 3. Redes sociais: período atual contra o anterior. */}
    {social && <section className="mb-8">
      <SectionHead title="Redes sociais" note={'Instagram @muvens_ag · '+dateBR(since)+' a '+dateBR(until)} href={'/marketing?brand=muvens&tab=analytics&days='+days}/>
      {account?.status !== 'connected' && <div className="mb-3 flex gap-2 rounded-xl border border-line bg-surface p-3 text-xs text-muted"><CircleAlert size={16} className="shrink-0"/> Não foi possível consultar a conta do Instagram agora.</div>}
      <div className="grid gap-3 sm:grid-cols-3">
        <NumberTile label="Seguidores" value={fmt(account?.profile?.followers_count)} note="Total atual do perfil" icon={UsersRound}/>
        <CompareTile label="Alcance" icon={Eye} current={current?.reach} previous={previous?.reach} days={days}/>
        <CompareTile label="Interações" icon={Heart} current={current?.interactions} previous={previous?.interactions} days={days}/>
      </div>
    </section>}

    <div className={'grid items-start gap-5 '+(social && ads ? 'xl:grid-cols-2' : '')}>
      {/* 4. Tráfego pago: uma barra dividida entre Meta e Google. */}
      {ads && <section>
        <SectionHead title="Tráfego pago" note={'Investimento de '+dateBR(since)+' a '+dateBR(until)} href="/trafego?brand=muvens"/>
        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between text-[13px] text-muted"><span>Total investido</span><Megaphone size={18} strokeWidth={1.6}/></div>
          <strong className="mt-2 block text-[28px] font-semibold leading-none tracking-[-0.04em] tabular-nums">{currency(totalSpend, metaCurrency)}</strong>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-subtle" aria-hidden>
            <span className="h-full bg-[#1877F2]" style={{ width: pct(metaSpend, (metaSpend ?? 0) + (googleSpend ?? 0)) + '%' }}/>
            <span className="h-full bg-lime" style={{ width: pct(googleSpend, (metaSpend ?? 0) + (googleSpend ?? 0)) + '%' }}/>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <Link href="/trafego?brand=muvens" className="rounded-xl bg-subtle/60 p-3 hover:bg-subtle"><span className="flex items-center gap-2 text-xs text-muted"><span className="h-2.5 w-2.5 rounded-full bg-[#1877F2]"/>Meta Ads</span><strong className="mt-1 block tabular-nums">{currency(metaSpend, metaCurrency)}</strong></Link>
            <Link href="/marketing?brand=muvens&tab=google-ads" className="rounded-xl bg-subtle/60 p-3 hover:bg-subtle"><span className="flex items-center gap-2 text-xs text-muted"><span className="h-2.5 w-2.5 rounded-full bg-lime"/>Google Ads</span><strong className="mt-1 block tabular-nums">{currency(googleSpend, googleCurrency)}</strong></Link>
          </div>
          <p className="mt-3 text-xs text-muted">{totalSpend === undefined ? 'O total aparece quando as duas plataformas responderem para o mesmo período.' : google?.lastSyncedAt ? 'Google Ads sincronizado em ' + dateTimeBR(google.lastSyncedAt) + '.' : 'Valores informados pelas plataformas.'}</p>
        </div>
      </section>}

      {/* 5. Conteúdos em destaque com barra de engajamento relativa ao melhor post. */}
      {social && <section>
        <SectionHead title="Conteúdos em destaque" note="Curtidas + comentários no período" href={'/marketing?brand=muvens&tab=analytics&days='+days}/>
        <div className="rounded-2xl border border-line bg-surface p-3 sm:p-4">
          {notable.length === 0 ? <Empty>{posts?.error || 'Nenhuma publicação com métricas neste período.'}</Empty> : <div className="space-y-1">{notable.map((post, i) => {
            const score = (post.likes ?? 0) + (post.comments ?? 0);
            return <a key={post.id} href={post.url ?? undefined} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl p-2 hover:bg-subtle">
              <span className="w-4 shrink-0 text-center text-xs font-semibold text-muted">{i + 1}</span>
              <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-subtle">{post.thumbnail ? <img className="h-full w-full object-cover" src={post.thumbnail} alt="" referrerPolicy="no-referrer"/> : <Instagram size={18} className="text-muted"/>}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{post.caption || 'Publicação do Instagram'}</span>
                <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-subtle"><span className="block h-full rounded-full bg-lime" style={{ width: pct(score, topScore) + '%' }}/></span>
                <span className="mt-1 block text-[11px] text-muted">{dateBR(post.timestamp.slice(0,10))} · {fmt(post.likes)} curtidas · {fmt(post.comments)} comentários</span>
              </span>
            </a>;
          })}</div>}
        </div>
      </section>}
    </div>

    <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-muted">
      <p>— indica informação indisponível, nunca zero estimado.</p>
      <Link href="/dashboard" className="hover:text-fg">Ver versão anterior <ArrowRight className="inline" size={12}/></Link>
    </div>
  </div>;
}
