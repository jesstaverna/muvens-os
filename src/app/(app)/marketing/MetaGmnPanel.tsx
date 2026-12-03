import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { analyticsWindow, type AnalyticsDays } from '@/lib/instagram/analytics-period';
import { GMN_CAMPAIGN_MATCH, funnelByAd, insightFrom, costPerClient, type AdInsight, type FunnelLead } from '@/lib/meta-ads/gmn-funnel';

async function adInsights(days: AnalyticsDays): Promise<{ state: 'ok' | 'missing' | 'error'; rows: AdInsight[]; currency?: string }> {
  const token = process.env.META_ADS_MUVENS_ACCESS_TOKEN?.trim(), id = process.env.META_ADS_MUVENS_ACCOUNT_ID?.trim().replace(/^act_/, '');
  const version = process.env.META_ADS_GRAPH_VERSION || process.env.INSTAGRAM_GRAPH_VERSION || 'v27.0';
  if (!token || !id) return { state: 'missing', rows: [] };
  if (!/^\d{1,32}$/.test(id) || !/^v\d+\.\d+$/.test(version)) return { state: 'error', rows: [] };
  const { since, until } = analyticsWindow(days);
  const url = new URL(`https://graph.facebook.com/${version}/act_${id}/insights`);
  url.searchParams.set('level', 'ad'); url.searchParams.set('limit', '50');
  url.searchParams.set('fields', 'ad_id,ad_name,spend,impressions,reach,clicks,actions,account_currency');
  url.searchParams.set('time_range', JSON.stringify({ since, until }));
  url.searchParams.set('filtering', JSON.stringify([{ field: 'campaign.name', operator: 'CONTAIN', value: GMN_CAMPAIGN_MATCH }]));
  try {
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000) });
    const body = await res.json();
    if (!res.ok || body?.error || !Array.isArray(body?.data)) return { state: 'error', rows: [] };
    const rows = body.data.flatMap((r: Record<string, unknown>) => { const i = insightFrom(r); return i ? [i] : []; });
    const cur = body.data.find((r: Record<string, unknown>) => typeof r.account_currency === 'string')?.account_currency;
    return { state: 'ok', rows, currency: typeof cur === 'string' && /^[A-Z]{3}$/.test(cur) ? cur : undefined };
  } catch { return { state: 'error', rows: [] }; }
}

/** Resultados da campanha de formulário instantâneo por anúncio. "Indisponível" = a Meta/CRM não informou; "0" = valor real zero. */
export async function MetaGmnPanel({ supabase, days }: { supabase: SupabaseClient; days: AnalyticsDays }) {
  const { since } = analyticsWindow(days);
  const [ins, { data: leads }, { data: stages }] = await Promise.all([
    adInsights(days),
    supabase.from('leads').select('ad_id, meta_ad_name, stage_id, client_id').eq('form_origin', 'meta_gmn').gte('created_at', since).limit(2000),
    supabase.from('pipeline_stages').select('id, position, kind'),
  ]);
  const st = new Map((stages ?? []).map((s) => [s.id as string, s]));
  const funnel = funnelByAd((leads ?? []).map((l): FunnelLead => ({ ad_id: l.ad_id, meta_ad_name: l.meta_ad_name, client_id: l.client_id, stage_position: st.get(l.stage_id)?.position ?? 0, stage_kind: (st.get(l.stage_id)?.kind ?? 'open') as FunnelLead['stage_kind'] })));
  const byAd = new Map(funnel.map((f) => [f.adId, f]));
  const ids = [...new Set([...ins.rows.map((r) => r.adId), ...funnel.map((f) => f.adId)])];
  const num = (n: number | undefined, money = false) => n === undefined ? <span className="text-muted" title="Dado não informado pela Meta">Indisponível</span> : <>{n.toLocaleString('pt-BR', money ? { style: 'currency', currency: ins.currency ?? 'BRL' } : { maximumFractionDigits: 2 })}</>;
  const n0 = (n: number | null) => n === null ? <span className="text-muted">Indisponível</span> : <>{n.toLocaleString('pt-BR', { style: 'currency', currency: ins.currency ?? 'BRL' })}</>;
  const total = { spend: ins.rows.some((r) => r.metrics.spend !== undefined) ? ins.rows.reduce((s, r) => s + (r.metrics.spend ?? 0), 0) : undefined, clients: funnel.reduce((s, f) => s + f.clients, 0) };
  return <section className="card overflow-x-auto"><h3 className="font-semibold">Google Meu Negócio · formulário instantâneo (por anúncio)</h3>
    <p className="mt-1 text-xs text-muted">{ins.state === 'ok' ? 'Métricas da Meta somente leitura, filtradas pela campanha de formulário instantâneo.' : ins.state === 'missing' ? 'Métricas da Meta indisponíveis: token de leitura da conta Muvens não configurado.' : 'A Meta não retornou as métricas deste período.'} Funil vindo do CRM desde {since}. Aberturas do formulário, taxa de conclusão e conversas no WhatsApp não são expostas pela API e aparecem como indisponíveis.</p>
    {ids.length ? <table className="mt-4 w-full whitespace-nowrap text-sm"><thead className="text-left text-xs text-muted"><tr>{['Anúncio', 'Investimento', 'Impressões', 'Alcance', 'CPM', 'CTR', 'CPC', 'Aberturas', 'Enviados', 'Conclusão', 'Custo por lead', 'Conversas WhatsApp', 'Qualificados', 'Propostas', 'Clientes', 'CAC'].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
      <tbody>{ids.map((id) => { const i = ins.rows.find((r) => r.adId === id), f = byAd.get(id), m = i?.metrics; const crm = f?.leads ?? 0; return <tr key={id} className="border-t border-line"><td className="min-w-48 whitespace-normal p-2 font-medium">{i?.adName ?? f?.adName ?? id}</td>
        <td className="p-2">{num(m?.spend, true)}</td><td className="p-2">{num(m?.impressions)}</td><td className="p-2">{num(m?.reach)}</td><td className="p-2">{num(m?.cpm, true)}</td><td className="p-2">{m?.ctr === undefined ? num(undefined) : num(m.ctr) }{m?.ctr !== undefined && '%'}</td><td className="p-2">{num(m?.cpc, true)}</td>
        <td className="p-2">{num(undefined)}</td><td className="p-2">{crm}</td><td className="p-2">{num(undefined)}</td><td className="p-2">{n0(m?.spend !== undefined && crm > 0 ? m.spend / crm : null)}</td><td className="p-2">{num(undefined)}</td>
        <td className="p-2">{f?.qualified ?? 0}</td><td className="p-2">{f?.proposals ?? 0}</td><td className="p-2">{f?.clients ?? 0}</td><td className="p-2">{n0(costPerClient(m?.spend, f?.clients ?? 0))}</td></tr>; })}</tbody>
      <tfoot><tr className="border-t border-line font-medium"><td className="p-2">Total</td><td className="p-2">{num(total.spend, true)}</td><td colSpan={7} /><td className="p-2">{funnel.reduce((s, f) => s + f.leads, 0)}</td><td colSpan={5} className="p-2 text-xs font-normal text-muted">CAC geral: {n0(costPerClient(total.spend, total.clients))}</td></tr></tfoot></table>
      : <p className="mt-4 text-sm text-muted">Nenhum anúncio com dados no período. A campanha ainda não foi publicada ou não gerou leads.</p>}
    <p className="mt-3 text-xs text-muted">Qualificado = lead na etapa Qualificação ou adiante; proposta = Proposta Enviada ou adiante; cliente = etapa Fechado. Custo por lead = investimento ÷ leads gravados no CRM.</p></section>;
}
