import Link from 'next/link';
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
import {leadModalHref,PAID_LEAD_SOURCES,type LeadModalFilters} from '@/lib/leads/modal-navigation';

export const metadata = { title: 'Central Comercial' };
type SP = { view?: string; q?: string; owner?: string; origin?: string; channel?: string; scope?: string };

export default async function CRM({ searchParams }: { searchParams: Promise<SP> }) {
  const { supabase,profile } = await requireModule('crm');
  const sp = await searchParams;
  const view = ['kanban', 'lista', 'calendario'].includes(sp.view ?? '') ? sp.view! : 'kanban';
  const scope=sp.scope==='paid'?'paid':'all';
  const [y, m] = todayBR().split('-').map(Number);
  const { from, to } = monthRange(y, m);

  const q = (sp.q ?? '').replace(/[%,()]/g, ' ').trim().slice(0,80);
  let query = supabase.from('leads').select('id, name, company, whatsapp, phone, email, source, service_interest, notes, form_origin, form_name, potential_value, stage_id, owner:profiles!leads_owner_id_fkey(full_name), owner_id, last_contact_at, created_at, next_action, next_action_at, pipeline_stages(name, kind)').order('created_at', { ascending: false }).limit(500);
  if (q) query = query.or(`name.ilike.%${q}%,company.ilike.%${q}%,email.ilike.%${q}%`);
  if (sp.owner) query = query.eq('owner_id', sp.owner);
  const origin = sp.origin === 'quote' || sp.origin === 'sites' || sp.origin === 'diagnostico' || sp.origin === 'gmn' || sp.origin === 'meta_gmn' ? sp.origin : '';
  const channels: string[] = scope==='paid' ? [...PAID_LEAD_SOURCES] : [...PAID_LEAD_SOURCES,'Google Orgânico','Social Orgânico','Tráfego Direto','Outros'];
  const channel = channels.includes(sp.channel ?? '') ? sp.channel! : '';
  if (scope==='paid') query=query.in('source',[...PAID_LEAD_SOURCES]);
  if (channel) query = query.eq('source', channel);
  if (origin === 'quote') query = query.or('form_name.eq.LP Criação de Sites,notes.ilike.*origem formulario: LP Criação de Sites*');
  else if (origin) query = query.eq('form_origin', origin);

  const [{ data: stages }, { data: leads, error: leadsError }, { data: conv }, { data: owners }, { data: reminders }] = await Promise.all([
    supabase.from('pipeline_stages').select('id, name, kind').eq('active', true).order('position'),
    query,
    supabase.rpc('crm_conversion', { p_from: from, p_to: to }),
    supabase.from('profiles').select('id, full_name').in('role', ['admin', 'comercial']).eq('active', true),
    supabase.from('lead_reminders').select('id, title, due_at, lead_id, leads(name)').is('done_at', null).order('due_at').limit(50),
  ]);

  const scoreResult=(leads??[]).length?await supabase.from('lead_qualifications').select('lead_id,score,fit,answered_at').in('lead_id',(leads??[]).map(l=>l.id)).eq('status','respondido').order('answered_at',{ascending:false}).limit(500):{data:[],error:null};
  const scores=crmQuestionnaireScores((scoreResult.data??[]) as QuestionnaireScore[]);
  const now = new Date();
  const k: KLead[] = (leads ?? []).map((l) => {
    const d = relativeDays(l.last_contact_at ?? l.created_at, now) ?? 0;
    const owner = Array.isArray(l.owner) ? l.owner[0] : l.owner;
    return { questionnaire:scores.get(l.id)??null,id: l.id, name: l.name, company: l.company, potential_value: Number(l.potential_value), owner: owner?.full_name ?? null, stage_id: l.stage_id, daysSinceContact: d, stale: d >= 3, channel: l.source, interest: l.service_interest, origin: formOrigin(l.service_interest, l.notes, l.form_origin, l.form_name), nextAction: l.next_action, nextActionAt: l.next_action_at };
  });
  const metaCount=k.filter(l=>['Meta Ads','Facebook Ads','Instagram Ads'].includes(l.channel??'')).length;
  const googleCount=k.filter(l=>l.channel==='Google Ads').length;
  const c = (conv ?? {}) as Record<string, number>;
  const stale = k.filter((l) => l.stale && stages?.find((s) => s.id === l.stage_id)?.kind === 'open').length;
  const modalFilters:LeadModalFilters={from:view as 'kanban'|'lista'|'calendario',q,owner:sp.owner,origin,channel,scope};
  const href = (v: string) => `/crm?view=${v}${q ? `&q=${encodeURIComponent(q)}` : ''}${sp.owner ? `&owner=${encodeURIComponent(sp.owner)}` : ''}${origin ? `&origin=${origin}` : ''}${channel ? `&channel=${encodeURIComponent(channel)}` : ''}${scope==='paid'?'&scope=paid':''}`;

  // agenda: próximas ações + lembretes agrupados por dia
  const agenda = new Map<string, { when: string; label: string; lead: string; id: string }[]>();
  for (const l of leads ?? []) if (l.next_action_at && l.next_action) {
    const day = l.next_action_at.slice(0, 10); (agenda.get(day) ?? agenda.set(day, []).get(day)!).push({ when: l.next_action_at, label: l.next_action, lead: l.name, id: l.id });
  }
  for (const r of reminders ?? []) {
    if ((scope==='paid'||origin||channel||q||sp.owner) && !(leads ?? []).some(l => l.id === r.lead_id)) continue;
    const day = r.due_at.slice(0, 10); const lead = Array.isArray(r.leads) ? r.leads[0] : r.leads;
    (agenda.get(day) ?? agenda.set(day, []).get(day)!).push({ when: r.due_at, label: `Lembrete: ${r.title}`, lead: lead?.name ?? '', id: r.lead_id });
  }
  const days = [...agenda.keys()].sort();

  return (
    <>
      <div className="crm-workspace min-w-0">
      <PageHeader title="Central Comercial" subtitle={scope==='paid'?'Leads recebidos pelos anúncios Meta e Google.':'Todos os leads da Muvens, de qualquer canal.'} actions={<>{profile.role==='admin'&&<LinkButton href="/configuracoes#funil" className="btn btn-sm">Personalizar etapas</LinkButton>}<LinkButton href="/crm/novo" className="btn btn-primary btn-sm">Novo lead</LinkButton></>} />

      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm"><span className="font-semibold">Mostrar:</span><Link href="/crm" aria-current={scope==='all'?'page':undefined} className={'rounded-lg border px-3 py-2 '+(scope==='all'?'border-lime bg-lime/10 font-semibold':'border-line text-muted hover:bg-subtle')}>Todos os leads</Link><Link href="/crm?scope=paid" aria-current={scope==='paid'?'page':undefined} className={'rounded-lg border px-3 py-2 '+(scope==='paid'?'border-lime bg-lime/10 font-semibold':'border-line text-muted hover:bg-subtle')}>Só anúncios (Meta e Google)</Link></div>
      <section className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label={scope==='paid'?'Leads de anúncios':'Leads no mês'} value={leadsError?'—':scope==='paid'?k.length:(c.total??0)} />
        {scope==='paid'&&<Stat label="Meta Ads" value={leadsError?'—':metaCount} hint="Facebook e Instagram" />}
        {scope==='paid'&&<Stat label="Google Ads" value={leadsError?'—':googleCount} />}
        {scope==='all'&&<Stat label="Taxa de conversão (mês)" value={c.total ? pct((c.won / c.total) * 100) : '—'} hint={`${c.won ?? 0} fechados · ${c.lost ?? 0} perdidos · ${c.open ?? 0} abertos`} />}
        {scope==='all'&&<Stat label="Valor fechado (mês)" value={money(c.won_value)} />}
        <Stat label="Acompanhar" value={leadsError?'—':stale} tone={stale ? 'danger' : undefined} hint="Abertos há 3+ dias sem contato" />
      </section>

      {scope==='all'&&<div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-subtle/40 p-3"><div><p className="text-sm font-semibold">Prospecção anterior</p><p className="text-xs text-muted">Empresas pesquisadas, diagnósticos e histórico de contatos, separados dos leads de anúncios.</p></div><LinkButton href="/prospeccao?tab=prospectos&grp=todos&min=0" className="btn btn-sm">Consultar prospectos antigos</LinkButton></div>}
      {scope==='all'&&['admin','comercial'].includes(profile.role)&&<CommercialPriorities supabase={supabase} compact collapsed/>}
      {scoreResult.error&&<p className="text-xs text-warn mb-2">Pontuações de questionários indisponíveis.</p>}
      <Tabs current={view} items={[{ key: 'kanban', label: 'Kanban', href: href('kanban') }, { key: 'lista', label: 'Lista', href: href('lista') }, { key: 'calendario', label: 'Agenda', href: href('calendario') }]} />
      <FilterPanel ariaLabel="Filtrar leads" auto className="flex flex-wrap items-center gap-2"><input type="hidden" name="view" value={view} />{scope==='paid'&&<input type="hidden" name="scope" value="paid" />}
          <input name="q" defaultValue={q} maxLength={80} placeholder="Buscar nome, empresa, e-mail" className="input min-w-0 flex-[2_1_190px] !py-1.5" aria-label="Buscar leads" />
          <select name="owner" defaultValue={sp.owner ?? ''} className="input min-w-0 flex-[1_1_145px] !py-1.5" aria-label="Responsável"><option value="">Todos os responsáveis</option>{owners?.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}</select>
          <select name="origin" defaultValue={origin} className="input min-w-0 flex-[1_1_160px] !py-1.5" aria-label="Página ou formulário de origem"><option value="">Todas as páginas e formulários</option><option value="quote">LP CRIAÇÃO DE SITES</option><option value="sites">LP SITE CONTABILIDADE</option><option value="diagnostico">DIAGNÓSTICO SITE</option><option value="gmn">LP GOOGLE MEU NEGÓCIO</option><option value="meta_gmn">META ADS – GOOGLE MEU NEGÓCIO</option></select>
          <select name="channel" defaultValue={channel} className="input min-w-0 flex-[1_1_145px] !py-1.5" aria-label="De onde veio (canal)"><option value="">Todos os canais</option>{channels.map(c => <option key={c} value={c}>{c}</option>)}</select>
          <button className="btn btn-primary btn-sm">Aplicar</button>
          {(q||sp.owner||origin||channel)&&<Link href={'/crm?view='+view+(scope==='paid'?'&scope=paid':'')} className="px-2 py-2 text-xs text-muted underline underline-offset-4 hover:text-fg">Limpar filtros</Link>}
      </FilterPanel>

      {leadsError ? <Empty title="Não foi possível carregar os leads" text="Tente atualizar a página." /> : !k.length ? (
        <Empty title={q || sp.owner || origin || channel ? 'Nenhum lead encontrado' : 'Nenhum lead ainda'} text={q||sp.owner||origin||channel?'Altere os filtros para localizar outros contatos.':scope==='paid'?'Os contatos das campanhas Meta e Google aparecem aqui quando chegam ao CRM.':'Cadastre um contato ou aguarde novas entradas.'} action={scope==='paid'?<LinkButton href="/crm?scope=all" className="btn">Consultar histórico</LinkButton>:<LinkButton href="/crm/novo" className="btn btn-primary">Novo lead</LinkButton>} />
      ) : view === 'kanban' ? (
        <KanbanBoard stages={(stages ?? []) as { id: string; name: string; kind: 'open' | 'won' | 'lost' }[]} leads={k} modalFilters={modalFilters} />
      ) : view === 'lista' ? (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full"><thead><tr className="border-b border-line"><th className="th">Lead</th><th className="th">Etapa</th><th className="th">Próxima ação</th><th className="th">Serviço</th><th className="th">Origem</th><th className="th">Valor</th><th className="th">Responsável</th><th className="th">Último contato</th></tr></thead>
            <tbody>{[...(leads ?? [])].sort((a, b) => (a.next_action_at ?? '9999').localeCompare(b.next_action_at ?? '9999')).map((l) => {
              const st = Array.isArray(l.pipeline_stages) ? l.pipeline_stages[0] : l.pipeline_stages; const ow = Array.isArray(l.owner) ? l.owner[0] : l.owner;
              return (<tr key={l.id} className="border-b border-line last:border-0 hover:bg-subtle/60">
                <td className="td"><Link href={leadModalHref(l.id,modalFilters)} scroll={false} className="font-medium hover:underline">{l.name}</Link>{formOrigin(l.service_interest, l.notes, l.form_origin, l.form_name) && <div className="mt-1"><FormOriginTag origin={formOrigin(l.service_interest, l.notes, l.form_origin, l.form_name)} /></div>}<div className="text-xs text-muted">{l.company}</div>{l.service_interest&&<span className="badge">{l.service_interest}</span>}</td>
                <td className="td"><StageTag name={st?.name ?? "Sem etapa"} kind={st?.kind} /></td><td className="td">{l.next_action ? <span className={l.next_action_at && l.next_action_at.slice(0,10) < todayBR() ? 'font-medium text-danger' : ''}>{l.next_action}{l.next_action_at ? <span className="block text-xs">{dateBR(l.next_action_at)}</span> : null}</span> : <span className="text-muted">Sem próxima ação</span>}</td><td className="td">{l.service_interest ?? '—'}</td><td className="td">{l.source ?? '—'}</td>
                <td className="td">{money(l.potential_value)}</td><td className="td">{ow?.full_name ?? '—'}</td><td className="td whitespace-nowrap">{l.last_contact_at ? dateBR(l.last_contact_at) : 'Nunca'}</td></tr>);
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
