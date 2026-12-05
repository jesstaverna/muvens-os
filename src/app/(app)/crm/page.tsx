import Link from 'next/link';
import {syncMetaNow} from './actions';
import {SubmitButton} from '@/components/SubmitButton';
import {crmQuestionnaireScores,type QuestionnaireScore} from '@/lib/leads/crm-score';
import { CommercialPriorities } from '@/components/CommercialPriorities';
import { StageTag } from './StageTag';
import { FormOriginTag, formOrigin } from '@/components/FormOriginTag';
import { requireModule } from '@/lib/session';
import { PageHeader, Stat, Empty, Tabs } from '@/components/ui';
import { FilterPanel } from '@/components/FilterPanel';
import { KanbanBoard, type KLead } from './KanbanBoard';
import { dateBR, dateTimeBR, money, pct, relativeDays } from '@/lib/format';
import { monthRange, todayBR } from '@/lib/domain';
import { LinkButton } from '@/components/LinkButton';
import {leadModalHref,type LeadModalFilters} from '@/lib/leads/modal-navigation';

export const metadata = { title: 'CRM e Leads' };
type SP = { view?: string; q?: string; owner?: string; origin?: string; channel?: string };

export default async function CRM({ searchParams }: { searchParams: Promise<SP> }) {
  const { supabase,profile } = await requireModule('crm');
  const sp = await searchParams;
  const view = ['kanban', 'lista', 'calendario'].includes(sp.view ?? '') ? sp.view! : 'kanban';
  const [y, m] = todayBR().split('-').map(Number);
  const { from, to } = monthRange(y, m);

  const q = (sp.q ?? '').replace(/[%,()]/g, ' ').trim();
  let query = supabase.from('leads').select('id, name, company, whatsapp, phone, email, source, service_interest, notes, form_origin, potential_value, stage_id, owner:profiles!leads_owner_id_fkey(full_name), owner_id, last_contact_at, created_at, next_action, next_action_at, pipeline_stages(name, kind)').order('created_at', { ascending: false }).limit(500);
  if (q) query = query.or(`name.ilike.%${q}%,company.ilike.%${q}%,email.ilike.%${q}%`);
  if (sp.owner) query = query.eq('owner_id', sp.owner);
  const origin = sp.origin === 'sites' || sp.origin === 'diagnostico' || sp.origin === 'gmn' || sp.origin === 'meta_gmn' ? sp.origin : '';
  const channels = ['Google Ads', 'Meta Ads', 'Google Orgânico', 'Social Orgânico', 'Tráfego Direto', 'Outros', 'Facebook Ads', 'Instagram Ads'];
  const channel = channels.includes(sp.channel ?? '') ? sp.channel! : '';
  if (channel) query = query.eq('source', channel);
  if (origin) query = query.eq('form_origin', origin);

  const [{ data: stages, error: stagesError }, { data: leads, error: leadsError }, { data: conv, error: conversionError }, { data: owners }, { data: reminders }] = await Promise.all([
    supabase.from('pipeline_stages').select('id, name, kind').eq('active', true).order('position'),
    query,
    supabase.rpc('crm_conversion', { p_from: from, p_to: to }),
    supabase.from('profiles').select('id, full_name').in('role', ['admin', 'comercial']).eq('active', true),
    view==='calendario'?supabase.from('lead_reminders').select('id, title, due_at, lead_id, leads(name)').is('done_at', null).order('due_at').limit(50):Promise.resolve({data:null}),
  ]);

  const scoreResult=(leads??[]).length?await supabase.from('lead_qualifications').select('lead_id,score,fit,answered_at').in('lead_id',(leads??[]).map(l=>l.id)).eq('status','respondido').order('answered_at',{ascending:false}).limit(500):{data:[],error:null};
  const scores=crmQuestionnaireScores((scoreResult.data??[]) as QuestionnaireScore[]);
  const now = new Date();
  const k: KLead[] = (leads ?? []).map((l) => {
    const d = relativeDays(l.last_contact_at ?? l.created_at, now) ?? 0;
    const owner = Array.isArray(l.owner) ? l.owner[0] : l.owner;
    return { questionnaire:scores.get(l.id)??null,id: l.id, name: l.name, company: l.company, potential_value: Number(l.potential_value), owner: owner?.full_name ?? null, stage_id: l.stage_id, daysSinceContact: d, stale: d >= 3, channel:l.source, service:l.service_interest, nextAction:l.next_action, nextActionAt:l.next_action_at, origin: formOrigin(l.service_interest, l.notes, l.form_origin) };
  });
  const c = (conv ?? {}) as Record<string, number>;
  const stale = k.filter((l) => l.stale && stages?.find((s) => s.id === l.stage_id)?.kind === 'open').length;
  const modalFilters:LeadModalFilters={from:view as 'kanban'|'lista'|'calendario',q,owner:sp.owner,origin,channel};
  const href = (v: string) => `/crm?view=${v}${q ? `&q=${encodeURIComponent(q)}` : ''}${sp.owner ? `&owner=${encodeURIComponent(sp.owner)}` : ''}${origin ? `&origin=${origin}` : ''}${channel ? `&channel=${encodeURIComponent(channel)}` : ''}`;

  // agenda: próximas ações + lembretes agrupados por dia
  const agenda = new Map<string, { when: string; label: string; lead: string; id: string }[]>();
  for (const l of leads ?? []) if (l.next_action_at && l.next_action) {
    const day = l.next_action_at.slice(0, 10); (agenda.get(day) ?? agenda.set(day, []).get(day)!).push({ when: l.next_action_at, label: l.next_action, lead: l.name, id: l.id });
  }
  for (const r of reminders ?? []) {
    if ((q || sp.owner || origin || channel) && !(leads ?? []).some(l => l.id === r.lead_id)) continue;
    const day = r.due_at.slice(0, 10); const lead = Array.isArray(r.leads) ? r.leads[0] : r.leads;
    (agenda.get(day) ?? agenda.set(day, []).get(day)!).push({ when: r.due_at, label: `Lembrete: ${r.title}`, lead: lead?.name ?? '', id: r.lead_id });
  }
  const days = [...agenda.keys()].sort();

  return (
    <>
      <div className="crm-workspace min-w-0 [&>header]:!mb-3 [&>header]:gap-2 [&>header_.h1]:text-2xl [&>nav]:!mb-2 [&>form]:!mb-3 [&>form]:!p-2">
      <PageHeader title="CRM e Leads" subtitle="Funil comercial da Muvens." actions={<>{profile.role==='admin'&&<details className="relative"><summary className="btn btn-sm cursor-pointer list-none">Mais opções</summary><div className="absolute right-0 top-full z-30 mt-1 min-w-48 space-y-2 rounded-xl border border-line bg-surface p-2 shadow-lg"><form action={syncMetaNow}><SubmitButton className="btn btn-sm w-full" pendingText="Sincronizando…">Sincronizar Meta</SubmitButton></form><LinkButton href="/configuracoes#funil" className="btn btn-sm w-full">Personalizar etapas</LinkButton></div></details>}<LinkButton href="/crm/novo" className="btn btn-primary btn-sm">Novo lead</LinkButton></>} />

      <section className="mb-3 grid grid-cols-2 gap-2 xl:grid-cols-4 [&_.card]:!rounded-xl [&_.card]:!p-3 [&_.card>div:nth-child(2)]:!mt-1 [&_.card>div:nth-child(2)]:!text-xl [&_.card>div:first-child]:!text-[11px]">
        <Stat label="Leads no mês" value={conversionError?'—':c.total??0} />
        <Stat label="Taxa de conversão (mês)" value={c.total ? pct((c.won / c.total) * 100) : '—'} hint={`${c.won ?? 0} fechados · ${c.lost ?? 0} perdidos · ${c.open ?? 0} abertos`} />
        <Stat label="Valor fechado (mês)" value={conversionError?'—':money(c.won_value)} />
        <Stat label="Sem acompanhamento" value={leadsError||stagesError?'—':stale} tone={stale ? 'danger' : undefined} hint="Nos leads exibidos · 3+ dias sem contato" />
      </section>

      <CommercialPriorities supabase={supabase} compact collapsed/>
      {scoreResult.error&&<p className="text-xs text-warn mb-2">Pontuações de questionários indisponíveis.</p>}
      <Tabs current={view} items={[{ key: 'kanban', label: 'Kanban', href: href('kanban') }, { key: 'lista', label: 'Lista', href: href('lista') }, { key: 'calendario', label: 'Agenda', href: href('calendario') }]} />
      <FilterPanel ariaLabel="Filtrar leads" className="flex flex-wrap items-center gap-2"><input type="hidden" name="view" value={view} />
          <input name="q" defaultValue={q} maxLength={80} placeholder="Buscar nome, empresa, e-mail" className="input min-w-0 flex-[2_1_190px] !py-1.5" aria-label="Buscar leads" />
          <details className="min-w-0 flex-[1_1_150px]" open={!!(sp.owner||origin||channel)}><summary className="cursor-pointer rounded-lg border border-line px-3 py-2 text-xs font-medium">Filtros avançados</summary><div className="mt-2 grid gap-2 sm:grid-cols-3">
          <select name="owner" defaultValue={sp.owner ?? ''} className="input min-w-0 flex-[1_1_145px] !py-1.5" aria-label="Responsável"><option value="">Todos</option>{owners?.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}</select>
          <select name="origin" defaultValue={origin} className="input min-w-0 flex-[1_1_160px] !py-1.5" aria-label="Origem do formulário"><option value="">Todas as origens</option><option value="sites">LP SITE CONTABILIDADE</option><option value="diagnostico">DIAGNÓSTICO SITE</option><option value="gmn">LP GOOGLE MEU NEGÓCIO</option><option value="meta_gmn">META ADS – GOOGLE MEU NEGÓCIO</option></select>
          <select name="channel" defaultValue={channel} className="input min-w-0 flex-[1_1_145px] !py-1.5" aria-label="Canal de aquisição"><option value="">Todos os canais</option>{channels.map(c => <option key={c} value={c}>{c}</option>)}</select></div></details>
          <button className="btn btn-primary btn-sm">Aplicar</button>
          {(q||sp.owner||origin||channel)&&<Link href={'/crm?view='+view} className="px-2 py-2 text-xs text-muted underline underline-offset-4 hover:text-fg">Limpar filtros</Link>}
      </FilterPanel>

      {leadsError||stagesError ? <Empty title="CRM temporariamente indisponível" text="Não foi possível consultar os registros. Atualize a página." action={<LinkButton href={href(view)} className="btn">Tentar novamente</LinkButton>}/> : !k.length ? (
        <Empty title={q || sp.owner || origin || channel ? 'Nenhum lead encontrado' : 'Nenhum lead ainda'} text={q||sp.owner||origin||channel?"Ajuste os filtros para consultar outros leads.":"Os leads recebidos pelas integrações configuradas aparecem aqui. Também é possível cadastrar manualmente."} action={<LinkButton href={q||sp.owner||origin||channel?"/crm":"/crm/novo"} className="btn btn-primary">{q||sp.owner||origin||channel?"Limpar filtros":"Novo lead"}</LinkButton>} />
      ) : view === 'kanban' ? (
        <KanbanBoard stages={(stages ?? []) as { id: string; name: string; kind: 'open' | 'won' | 'lost' }[]} leads={k} modalFilters={modalFilters} />
      ) : view === 'lista' ? (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full"><thead><tr className="border-b border-line"><th className="th">Lead</th><th className="th">Etapa</th><th className="th">Serviço</th><th className="th">Origem</th><th className="th">Valor</th><th className="th">Responsável</th><th className="th">Próxima ação</th></tr></thead>
            <tbody>{(leads ?? []).map((l) => {
              const st = Array.isArray(l.pipeline_stages) ? l.pipeline_stages[0] : l.pipeline_stages; const ow = Array.isArray(l.owner) ? l.owner[0] : l.owner;
              return (<tr key={l.id} className="border-b border-line last:border-0 hover:bg-subtle/60">
                <td className="td"><Link href={leadModalHref(l.id,modalFilters)} scroll={false} className="font-medium hover:underline">{l.name}</Link>{formOrigin(l.service_interest, l.notes, l.form_origin) && <div className="mt-1"><FormOriginTag origin={formOrigin(l.service_interest, l.notes, l.form_origin)} /></div>}<div className="text-xs text-muted">{l.company}</div></td>
                <td className="td"><StageTag name={st?.name ?? "Sem etapa"} kind={st?.kind} /></td><td className="td">{l.service_interest ?? '—'}</td><td className="td">{l.source ?? '—'}</td>
                <td className="td">{money(l.potential_value)}</td><td className="td">{ow?.full_name ?? '—'}</td><td className="td whitespace-nowrap">{l.next_action||'Definir próximo passo'}{l.next_action_at&&<div className="text-xs text-muted">{dateBR(l.next_action_at)}</div>}</td></tr>);
            })}</tbody></table>
        </div>
      ) : (
        days.length ? (
          <div className="space-y-4">{days.map((d) => (
            <section key={d} className="card !p-5"><h3 className="mb-3 text-sm font-semibold">{dateBR(d)}</h3>
              <ul className="space-y-2">{agenda.get(d)!.sort((a, b) => a.when.localeCompare(b.when)).map((e, i) => (
                <li key={i} className="flex items-center justify-between gap-3 text-sm"><span><span className="text-muted">{dateTimeBR(e.when).slice(-5)}</span> — {e.label}</span><Link href={leadModalHref(e.id,modalFilters)} scroll={false} className="underline">{e.lead}</Link></li>))}</ul></section>))}</div>
        ) : <Empty title="Agenda vazia" text="Defina a próxima ação ou crie lembretes nos leads para vê-los aqui." />
      )}
      </div>
    </>
  );
}
