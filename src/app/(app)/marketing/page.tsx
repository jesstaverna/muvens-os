import Link from 'next/link';
import { requireModule } from '@/lib/session';
import { PageHeader, Stat } from '@/components/ui';
import { checkInstagramAccounts } from '@/lib/instagram/connection';

export const metadata = { title: 'Central de Marketing' };
export const dynamic = 'force-dynamic';

export default async function Marketing() {
  await requireModule('marketing');
  const accounts = await checkInstagramAccounts();
  return <>
    <PageHeader title="Central de Marketing" subtitle="Conexões do Instagram — primeira etapa, somente leitura." actions={<Link href="/marketing" className="btn btn-sm">Verificar conexão</Link>} />
    <div className="mb-6 grid gap-4 md:grid-cols-2">
      {accounts.map((a) => <section key={a.username} className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="font-semibold">{a.brand}</h2><p className="text-sm text-muted">@{a.username}</p></div>
          <span className={'badge ' + (a.status === 'connected' ? 'text-ok' : 'text-warn')}>{a.status === 'connected' ? 'Identidade validada' : a.status === 'missing' ? 'Token pendente' : 'Falha na conexão'}</span>
        </div>
        {a.profile ? <div className="mt-4 grid grid-cols-2 gap-2">
          <Stat label="Seguidores" value={a.profile.followers_count?.toLocaleString('pt-BR') ?? 'Indisponível'} />
          <Stat label="Publicações" value={a.profile.media_count?.toLocaleString('pt-BR') ?? 'Indisponível'} />
        </div> : <p className="mt-4 text-sm text-muted">{a.detail}</p>}
        {a.host && <p className="mt-3 text-xs text-muted">Consulta real via {a.host}. Não comprova permissões de publicação, métricas detalhadas ou mensagens.</p>}
      </section>)}
    </div>
    <section className="card">
      <h2 className="font-semibold">Próximas etapas</h2>
      <p className="mt-2 text-sm text-muted">Calendário editorial, agendamento, insights detalhados, inbox e automações de comentários e Direct ainda não implementados. Nenhuma publicação, alteração de anúncios ou mensagem será enviada por este módulo. Mantenha o ManyChat ativo.</p>
    </section>
  </>;
}
