import Link from 'next/link';
import { personName } from '@/lib/people';
import { requireModule } from '@/lib/session';
import { PageHeader, Empty } from '@/components/ui';
import { FilterPanel } from '@/components/FilterPanel';
import { money } from '@/lib/format';
import { LinkButton } from '@/components/LinkButton';

export const metadata = { title: 'Clientes' };
import { CLIENT_STATUS, statusInfo } from '@/lib/client-status';
import { changeClientStatus } from './actions';
import { SubmitButton } from '@/components/SubmitButton';

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { supabase, profile } = await requireModule('clientes');
  const { q = '', status = 'ativo' } = await searchParams;
  const term = q.replace(/[%,()]/g, ' ').trim();
  let query = supabase.from('clients').select('id, name, segment, status, email, phone, owner:profiles!clients_owner_id_fkey(full_name, email)').order('name').limit(300);
  if (term) query = query.or(`name.ilike.%${term}%,legal_name.ilike.%${term}%,email.ilike.%${term}%`);
  if (['ativo', 'pausado', 'encerrado'].includes(status)) query = query.eq('status', status);
  const seeMoney = ['admin', 'comercial', 'financeiro'].includes(profile.role);
  const [{ data: clients }, { data: services }] = await Promise.all([
    query,
    seeMoney ? supabase.from('client_services').select('client_id, value').eq('billing', 'mensal').eq('status', 'ativo') : Promise.resolve({ data: [] as { client_id: string; value: number }[] }),
  ]);
  const mrr = new Map<string, number>();
  services?.forEach((s) => mrr.set(s.client_id, (mrr.get(s.client_id) ?? 0) + Number(s.value)));
  const canCreate = ['admin', 'comercial', 'financeiro'].includes(profile.role);

  return (
    <>
      <PageHeader title="Clientes" subtitle="Cadastro único compartilhado por CRM, propostas e financeiro." actions={canCreate ? <LinkButton href="/clientes/novo" className="btn btn-primary">Novo cliente</LinkButton> : undefined} />
      <FilterPanel ariaLabel="Filtrar clientes" className="flex flex-wrap items-center gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por nome ou e-mail" maxLength={80} className="input min-w-0 flex-[2_1_200px] sm:max-w-sm" aria-label="Buscar clientes" />
        <select name="status" defaultValue={status} className="input min-w-0 flex-[1_1_170px] sm:max-w-[200px]" aria-label="Situação"><option value="todos">Todas as situações</option>{CLIENT_STATUS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
        <button className="btn btn-primary">Aplicar</button>
        {(q||status!=='ativo')&&<Link href="/clientes" className="px-2 py-2 text-xs text-muted underline underline-offset-4 hover:text-fg">Limpar filtros</Link>}
      </FilterPanel>
      {!clients?.length ? <Empty title="Nenhum cliente" text="Clientes são criados automaticamente quando uma proposta é aceita, ou manualmente aqui." action={canCreate ? <LinkButton href="/clientes/novo" className="btn btn-primary">Novo cliente</LinkButton> : undefined} /> : (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full"><thead><tr className="border-b border-line"><th className="th">Cliente</th><th className="th">Segmento</th><th className="th">Contato</th><th className="th">Responsável</th>{seeMoney && <th className="th">Mensalidade</th>}<th className="th">Situação</th></tr></thead>
            <tbody>{clients.map((c) => (
              <tr key={c.id} className="border-b border-line last:border-0 hover:bg-subtle/60">
                <td className="td"><Link href={`/clientes/${c.id}`} className="font-medium hover:underline">{c.name}</Link></td><td className="td">{c.segment ?? '—'}</td>
                <td className="td text-muted">{c.email ?? c.phone ?? '—'}</td><td className="td">{personName((Array.isArray(c.owner) ? c.owner[0] : c.owner) as { full_name: string | null; email: string | null } | null, '—')}</td>{seeMoney && <td className="td">{mrr.has(c.id) ? money(mrr.get(c.id)) : '—'}</td>}
                <td className="td"><span className={`badge ${statusInfo(c.status).tone}`}>{statusInfo(c.status).label}</span>{canCreate && <details className="mt-2"><summary className="cursor-pointer text-xs text-muted underline">Alterar situação</summary><form action={changeClientStatus.bind(null, c.id)} className="mt-2 flex min-w-44 flex-wrap gap-2"><input type="hidden" name="returnTo" value="list"/><select aria-label="Nova situação" name="status" defaultValue={c.status} className="input !py-1.5">{CLIENT_STATUS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select><SubmitButton className="btn btn-sm" confirm="Alterar a situação cadastral? Os serviços e lançamentos financeiros não serão alterados.">Salvar</SubmitButton></form></details>}</td></tr>))}</tbody></table>
        </div>)}
    </>
  );
}
