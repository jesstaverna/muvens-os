import Link from 'next/link';
import { requireModule } from '@/lib/session';
import { PageHeader, Stat, Tabs } from '@/components/ui';
import { checkInstagramBrand, checkInstagramAccounts, getRecentPosts, type InstagramBrand } from '@/lib/instagram/connection';

import { EditorialCalendar } from './EditorialCalendar';

export const metadata = { title: 'Central de Marketing' };
export const dynamic = 'force-dynamic';

const sections = [
  { key: 'overview', label: 'Visão geral', ready: true, description: 'Indicadores atuais da conta selecionada.' },
  { key: 'calendar', label: 'Calendário editorial', ready: true, description: 'Consulte o planejamento e os briefings de produção.' },
  { key: 'feed', label: 'Feed', ready: true, description: 'Consulta às publicações recentes no Instagram.' },
  { key: 'schedule', label: 'Agendamento', ready: false, description: 'Publicação automática e fila de conteúdos.' },
  { key: 'automation', label: 'Automações', ready: false, description: 'Fluxos, palavras-chave, condições e respostas.' },
  { key: 'inbox', label: 'Inbox', ready: false, description: 'Comentários e Direct após validação dos webhooks.' },
  { key: 'analytics', label: 'Analytics', ready: true, description: 'Totais do perfil; insights por período ainda pendentes.' },
  { key: 'ads', label: 'Anúncios', ready: false, description: 'Métricas de campanhas após integração da conta de anúncios.' },
  { key: 'integrations', label: 'Integrações', ready: true, description: 'Status das duas conexões com a Meta.' },
];

function AccountCard({ a }: { a: Awaited<ReturnType<typeof checkInstagramBrand>> }) {
  return <section className="card">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="font-semibold">{a.brand}</h2><p className="text-sm text-muted">@{a.username}</p></div>
      <span className={'badge ' + (a.status === 'connected' ? 'text-ok' : 'text-warn')}>{a.status === 'connected' ? 'Identidade validada' : a.status === 'missing' ? 'Token pendente' : 'Falha na conexão'}</span>
    </div>
    {a.profile ? <div className="mt-4 grid grid-cols-2 gap-2">
      <Stat label="Seguidores" value={a.profile.followers_count?.toLocaleString('pt-BR') ?? 'Indisponível'} />
      <Stat label="Publicações" value={a.profile.media_count?.toLocaleString('pt-BR') ?? 'Indisponível'} />
    </div> : <p className="mt-4 text-sm text-muted">{a.detail}</p>}
    {a.host && <p className="mt-3 text-xs text-muted">Consulta real via {a.host}. Não comprova permissões de publicação, insights detalhados ou mensagens.</p>}
  </section>;
}

export default async function Marketing({ searchParams }: { searchParams: Promise<{ brand?: string; tab?: string; month?: string }> }) {
  const { supabase } = await requireModule('marketing');
  const sp = await searchParams;
  const brand: InstagramBrand = sp.brand === 'guria' ? 'guria' : 'muvens';
  const section = sections.find(s => s.key === sp.tab) ?? sections[0];
  const href = (tab: string, b: InstagramBrand = brand) => '/marketing?brand=' + b + '&tab=' + tab;
  const selected = brand === 'guria' ? 'Guria do Design' : 'Muvens Agência';
  const showProfile = section.key === 'overview' || section.key === 'analytics';
  const profile = showProfile ? await checkInstagramBrand(brand) : null;
  const accounts = section.key === 'integrations' ? await checkInstagramAccounts() : [];
  const feed = section.key === 'feed' ? await getRecentPosts(brand) : null;
  return <>
    <PageHeader title="Central de Marketing" subtitle="Gerencie suas marcas em um único lugar, com operações independentes." actions={<Link href={href(section.key)} className="btn btn-sm">Atualizar dados</Link>} />
    <div className="mb-6 flex flex-wrap items-center gap-2" aria-label="Selecionar marca">
      {(['muvens', 'guria'] as const).map(b => <Link key={b} href={href(section.key, b)} aria-current={brand === b ? 'true' : undefined} className={'rounded-xl border px-4 py-2 text-sm font-medium ' + (brand === b ? 'bg-lime text-black border-transparent' : 'border-line text-muted hover:text-fg')}>{b === 'muvens' ? 'Muvens Agência' : 'Guria do Design'}</Link>)}
    </div>
    <Tabs current={section.key} items={sections.map(s => ({ key: s.key, label: s.label, href: href(s.key) }))} />
    <div className="mb-5"><h2 className="text-xl font-semibold">{section.label} · {section.key === 'integrations' ? 'Todas as marcas' : selected}</h2><p className="mt-1 text-sm text-muted">{section.description}</p></div>
    {profile && <AccountCard a={profile} />}
    {section.key === 'overview' && <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {sections.filter(s => s.key !== 'overview').map(s => <Link key={s.key} href={href(s.key)} className="card block transition hover:border-fg">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{s.label}</h3><span className="text-xs text-muted">{s.ready ? 'Disponível parcialmente' : 'Em desenvolvimento'}</span></div>
        <p className="mt-2 text-sm text-muted">{s.description}</p>
      </Link>)}
    </div>}
    {section.key === 'analytics' && <p className="mt-4 text-sm text-muted">Os números acima são totais atuais. Ainda não há série histórica, alcance, impressões ou engajamento por período validado.</p>}
    {section.key === 'integrations' && <><div className="grid gap-4 md:grid-cols-2">{accounts.map(a => <AccountCard key={a.username} a={a} />)}</div><p className="mt-4 text-sm text-muted">Webhooks e permissões avançadas pendentes. Mantenha o ManyChat ativo.</p></>}
    {feed && <>{feed.error ? <section className="card text-sm text-muted">{feed.error}</section> : feed.posts.length === 0 ? <section className="card text-sm text-muted">Nenhuma publicação retornada nesta consulta.</section> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{feed.posts.map(post => <article className="card" key={post.id}>
      <div className="flex items-center justify-between gap-2"><span className="badge">{post.type}</span><span className="text-xs text-muted">{new Date(post.timestamp).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</span></div>
      <p className="mt-3 line-clamp-4 text-sm whitespace-pre-wrap">{post.caption || 'Sem legenda'}</p>
      <p className="mt-3 text-xs text-muted">Curtidas: {post.likes?.toLocaleString('pt-BR') ?? '—'} · Comentários: {post.comments?.toLocaleString('pt-BR') ?? '—'}</p>
      {post.url && <a className="mt-3 inline-block text-sm underline" href={post.url} target="_blank" rel="noopener noreferrer">Ver no Instagram</a>}
    </article>)}</div>}<p className="mt-4 text-xs text-muted">Até 12 publicações recentes. Prévia visual e planejamento de feed ainda não implementados.</p></>}
    {section.key === 'calendar' && <EditorialCalendar supabase={supabase} brand={brand} month={sp.month} />}
    {!section.ready && <section className="card"><h3 className="font-semibold">Em desenvolvimento</h3><p className="mt-2 text-sm text-muted">{section.description} Esta área ainda não executa ações nem apresenta dados simulados.</p></section>}
  </>;
}
