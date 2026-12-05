import Link from 'next/link';
import { Activity, CalendarDays, CircleCheck, Eye, Grid3X3, LayoutDashboard, Megaphone, MessageCircle, Send, Settings, Target, Users, Workflow, type LucideIcon } from 'lucide-react';
import { requireModule } from '@/lib/session';
import { PageHeader, Tabs } from '@/components/ui';
import { MetricTile } from './MetricTile';
import { checkInstagramBrand, checkInstagramAccounts, getRecentPosts, getInstagramInsights, type InstagramBrand, type InstagramInsights } from '@/lib/instagram/connection';

import { EditorialCalendar } from './EditorialCalendar';
import { VisualFeed } from './VisualFeed';
import { PlannedFeed } from './PlannedFeed';
import { SchedulingQueue } from './SchedulingQueue';
import { AutomationWorkspace } from './AutomationWorkspace';
import { InstagramInbox } from './InstagramInbox';
import { MetaAdsDashboard } from './MetaAdsDashboard';
import { MetaGmnPanel } from './MetaGmnPanel';
import { GoogleAdsDashboard, type GoogleAdsParams } from './GoogleAdsDashboard';
import { InstagramAnalytics } from './InstagramAnalytics';
import { analyticsDays } from '@/lib/instagram/analytics-period';

export const metadata = { title: 'Central de Marketing' };
export const dynamic = 'force-dynamic';

const sections = [
  { key: 'overview', label: 'Visão geral', ready: true, description: 'Indicadores atuais da conta selecionada.' },
  { key: 'calendar', label: 'Calendário editorial', ready: true, description: 'Consulte o planejamento e os briefings de produção.' },
  { key: 'feed', label: 'Feed', ready: true, description: 'Grade visual das publicações recentes no Instagram.' },
  { key: 'schedule', label: 'Agendamento', ready: true, description: 'Prepare conteúdos aprovados; publicação automática ainda desativada.' },
  { key: 'automation', label: 'Automações', ready: true, description: 'Fluxos, palavras-chave, condições e respostas.' },
  { key: 'inbox', label: 'Inbox', ready: true, description: 'Comentários e Direct após validação dos webhooks.' },
  { key: 'analytics', label: 'Analytics', ready: true, description: 'Totais do perfil, comparação de períodos e conteúdos em destaque.' },
  { key: 'ads', label: 'Meta Ads', ready: true, description: 'Métricas das campanhas da Meta (somente leitura).' },
  { key: 'google-ads', label: 'Google Ads', ready: true, description: 'Investimento, conversões e funil das campanhas do Google Ads (somente leitura).' },
  { key: 'integrations', label: 'Integrações', ready: true, description: 'Status das duas conexões com a Meta.' },
];

const sectionIcons: Record<string, LucideIcon> = { overview: LayoutDashboard, calendar: CalendarDays, feed: Grid3X3, schedule: Send, automation: Workflow, inbox: MessageCircle, analytics: Activity, ads: Megaphone, 'google-ads': Target, integrations: Settings };
function InsightsCards({ insights, profile }: { insights: InstagramInsights | null; profile: NonNullable<Awaited<ReturnType<typeof checkInstagramBrand>>['profile']> }) {
  const metrics = [
    { label: 'Alcance', value: insights?.reach, icon: Eye, tone: 'alcance', hint: 'Contas alcançadas · período' },
    { label: 'Interações', value: insights?.interactions, icon: Activity, tone: 'interacoes', hint: 'Total de interações · período' },
    { label: 'Seguidores', value: profile.followers_count, icon: Users, tone: 'seguidores', hint: 'Total atual' },
    { label: 'Publicações', value: profile.media_count, icon: Grid3X3, tone: 'publicacoes', hint: 'Total atual' },
  ] as const;
  return <><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Desempenho do Instagram</h3><span className="text-xs text-muted">{insights ? 'Dias completos (UTC) · ' + insights.since.split('-').reverse().join('/') + ' a ' + insights.until.split('-').reverse().join('/') : 'Totais atuais'}</span></div>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{metrics.map(m =>
      <MetricTile key={m.label} label={m.label} icon={m.icon} tone={m.tone}
        value={m.value?.toLocaleString('pt-BR') ?? '—'} hint={m.hint}/>
    )}</div>
    {insights?.unavailable && <p className="mt-3 text-xs text-muted">Métricas com traço ainda não foram retornadas pela Meta. Pode ser necessário autorizar insights; nenhum valor foi estimado.</p>}
  </>;
}

function AccountCard({ a }: { a: Awaited<ReturnType<typeof checkInstagramBrand>> }) {
  return <section className="card">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="font-semibold">{a.brand}</h2><p className="text-sm text-muted">@{a.username}</p></div>
      <span className={'badge ' + (a.status === 'connected' ? 'text-ok' : 'text-warn')}>{a.status === 'connected' ? 'Identidade validada' : a.status === 'missing' ? 'Token pendente' : 'Falha na conexão'}</span>
    </div>
    {a.profile ? <div className="mt-4 grid grid-cols-2 gap-2">
      <MetricTile label="Seguidores" icon={Users} tone="seguidores" value={a.profile.followers_count?.toLocaleString('pt-BR') ?? 'Indisponível'}/>
      <MetricTile label="Publicações" icon={Grid3X3} tone="publicacoes" value={a.profile.media_count?.toLocaleString('pt-BR') ?? 'Indisponível'}/>
    </div> : <p className="mt-4 text-sm text-muted">{a.detail}</p>}
    {a.host && <p className="mt-3 text-xs text-muted">Consulta real via {a.host}. Não comprova permissões de publicação, insights detalhados ou mensagens.</p>}
  </section>;
}

export default async function Marketing({ searchParams }: { searchParams: Promise<GoogleAdsParams & { brand?: string; tab?: string; month?: string; view?: string; selected?: string; format?: string; status?: string; inboxKind?:string; inboxState?:string; inboxEvent?:string; days?:string }> }) {
  const { supabase, profile: currentUser } = await requireModule('marketing');
  const sp = await searchParams;
  const brand: InstagramBrand = sp.brand === 'guria' ? 'guria' : 'muvens';
  const section = sections.find(s => s.key === sp.tab) ?? sections[0];
  // O editorial legado permanece acessível por links antigos e pelo histórico; a produção nova da Muvens fica em Tarefas.
  const navigationSections=sections.filter(s=>brand!=='muvens'||s.key!=='calendar');
  const href = (tab: string, b: InstagramBrand = brand) => '/marketing?brand=' + b + '&tab=' + tab;
  const selected = brand === 'guria' ? 'Guria do Design' : 'Muvens Agência';
  const showProfile = section.key === 'overview' || section.key === 'analytics';
  const profile = showProfile ? await checkInstagramBrand(brand) : null;
  const days=(section.key==='analytics'||section.key==='ads')?analyticsDays(sp.days):28;
  const insights = profile?.status === 'connected' ? await getInstagramInsights(brand,days,0,profile) : null;
  const accounts = section.key === 'integrations' ? await checkInstagramAccounts() : [];
  const plannedView = sp.view === 'planned';
  const feed = section.key === 'feed' && !plannedView ? await getRecentPosts(brand) : null;
  return <>
    <PageHeader title="Central de Marketing" subtitle="Gerencie suas marcas em um único lugar, com operações independentes." actions={<Link href={href(section.key)} className="btn btn-sm">Atualizar dados</Link>} />
    <div className="mb-6 flex flex-wrap items-center gap-2" aria-label="Selecionar marca">
      {(['muvens', 'guria'] as const).map(b => <Link key={b} href={href(section.key, b)} aria-current={brand === b ? 'true' : undefined} className={'rounded-xl border px-4 py-2 text-sm font-medium ' + (brand === b ? 'bg-lime text-black border-transparent' : 'border-line text-muted hover:text-fg')}>{b === 'muvens' ? 'Muvens Agência' : 'Guria do Design'}</Link>)}
    </div>
    <Tabs current={section.key} items={navigationSections.map(s => ({ key: s.key, label: s.label, href: href(s.key), icon: sectionIcons[s.key] }))} />
    <div className="mb-5"><h2 className="text-xl font-semibold">{section.label} · {section.key === 'integrations' ? 'Todas as marcas' : selected}</h2><p className="mt-1 text-sm text-muted">{section.description}</p></div>
    {profile && (profile.profile ? <section className="mb-6"><div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4"><div><p className="font-semibold">{profile.brand}</p><p className="text-xs text-muted">@{profile.username}</p></div><span className="flex items-center gap-1.5 text-xs font-medium text-ok"><CircleCheck className="h-4 w-4"/> Conectado ao Instagram</span></div><InsightsCards insights={insights} profile={profile.profile}/></section> : <AccountCard a={profile} />)}
    {section.key === 'overview' && <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {navigationSections.filter(s => s.key !== 'overview').map(s => <Link key={s.key} href={href(s.key)} className="card block transition hover:border-fg">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-semibold">{(() => { const I = sectionIcons[s.key]; return <I className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.7}/>; })()}{s.label}</h3><span className="text-xs text-muted">{s.ready ? 'Disponível parcialmente' : 'Em desenvolvimento'}</span></div>
        <p className="mt-2 text-sm text-muted">{s.description}</p>
      </Link>)}
    </div>}
    {brand==='muvens'&&section.key==='overview'&&<div className="mt-4 flex flex-wrap gap-2 text-xs"><Link href="/projetos/tarefas/nova?mode=monthly" className="btn btn-sm">Novo planejamento em Tarefas</Link><Link href={href('calendar')} className="btn btn-sm">Histórico editorial</Link></div>}
    {brand==='muvens'&&section.key==='calendar'&&<p className="mb-4 rounded-xl border border-line p-3 text-sm text-muted">Planejamentos anteriores preservados. <Link href="/projetos" className="underline">Novas demandas e planejamento mensal em Tarefas.</Link></p>}
    {section.key === 'analytics' && <InstagramAnalytics brand={brand} days={days} current={insights}/>}
    {section.key === 'integrations' && <><div className="grid gap-4 md:grid-cols-2">{accounts.map(a => <AccountCard key={a.username} a={a} />)}</div><p className="mt-4 text-sm text-muted">Webhooks e permissões avançadas pendentes. Mantenha o ManyChat ativo.</p></>}
    {section.key === 'feed' && <div className="mb-5 flex flex-wrap gap-2">{[{key:'published',label:'Publicados'},{key:'planned',label:'Planejados'}].map(v=><Link key={v.key} href={href('feed')+'&view='+v.key} className={'rounded-lg border px-4 py-2 text-sm font-medium '+((plannedView?v.key==='planned':v.key==='published')?'bg-lime text-black border-transparent':'border-line text-muted')}>{v.label}</Link>)}</div>}
    {section.key === 'feed' && plannedView && <PlannedFeed brand={brand}/>}
    {feed && <>{feed.error ? <section className="card text-sm text-muted">{feed.error}</section> : <VisualFeed key={brand} posts={feed.posts} />}<p className="mt-4 text-xs text-muted">Até 12 publicações recentes da conta selecionada. O recorte das miniaturas é apenas visual; os arquivos originais não são alterados.</p><Link className="btn btn-sm mt-4" href={href('calendar')}>{brand==='muvens'?'Histórico editorial':'Ver conteúdos planejados'}</Link></>}
    {section.key === 'calendar' && <EditorialCalendar supabase={supabase} brand={brand} month={sp.month} view={sp.view} selected={sp.selected} format={sp.format} status={sp.status} canEdit={currentUser.role === "admin" && brand === "muvens"} />}
    {section.key === 'schedule' && <SchedulingQueue brand={brand}/>}
    {section.key === 'automation' && <AutomationWorkspace key={brand} brand={brand}/>}
    {section.key === 'inbox' && <InstagramInbox key={brand} brand={brand} kind={sp.inboxKind} state={sp.inboxState} eventId={sp.inboxEvent}/>}
    {section.key === 'google-ads' && <GoogleAdsDashboard supabase={supabase} brand={brand} sp={sp} role={currentUser.role}/>}
    {section.key === 'ads' && <MetaAdsDashboard brand={brand} days={days}/>}
    {section.key === 'ads' && brand === 'muvens' && <MetaGmnPanel supabase={supabase} days={days}/>}
    {!section.ready && <section className="card"><h3 className="font-semibold">Em desenvolvimento</h3><p className="mt-2 text-sm text-muted">{section.description} Esta área ainda não executa ações nem apresenta dados simulados.</p></section>}
  </>;
}
