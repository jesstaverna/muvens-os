import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { derive, sumRaw, changePct, type DerivedMetrics, type RawMetrics } from './metrics';
import { funnelCosts, funnelCounts, groupByLanding, leadsByCampaign, type CrmLead } from './funnel';
import { buildRecommendations, type Recommendation } from './recommendations';

export interface ReportFilters { accountId?: string | null; brandId?: string | null; campaignStatus?: 'all' | 'ENABLED' | 'PAUSED'; campaignId?: string | null; from: string; to: string; prevFrom: string; prevTo: string }
type MRow = { level: string; entity_id: string; parent_id: string; metric_date: string; impressions: number | null; clicks: number | null; cost_micros: number | null; conversions: number | null; conversions_value: number | null };
const raw = (r: Partial<MRow>[]): RawMetrics => sumRaw(r.map(x => ({ impressions: x.impressions, clicks: x.clicks, costMicros: x.cost_micros, conversions: x.conversions, conversionsValue: x.conversions_value })));
async function paged<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[] | null> {
  const out: T[] = [];
  for (let i = 0; i < 40; i++) { const { data, error } = await build(i * 1000, i * 1000 + 999); if (error) return null; out.push(...(data ?? [])); if ((data?.length ?? 0) < 1000) return out; }
  return out;
}
export interface CampaignRow { id: string; name: string; status: string | null; channel: string | null; budgetMicros: number | null; budgetLimited: boolean | null; accountId: string; current: DerivedMetrics; previous: DerivedMetrics; crmLeads: number }
export interface GoogleAdsReport {
  state: 'not_connected' | 'no_accounts' | 'not_synced' | 'ready' | 'error';
  detail?: string;
  accounts: Array<{ id: string; customer_id: string; name: string | null; currency_code: string | null; brand_id: string | null; last_synced_at: string | null }>;
  currency: string | null;
  lastSyncedAt: string | null;
  total?: DerivedMetrics; previousTotal?: DerivedMetrics;
  series: Array<{ date: string; spend: number | null; clicks: number | null; conversions: number | null }>;
  campaigns: CampaignRow[];
  funnel?: ReturnType<typeof funnelCounts> & ReturnType<typeof funnelCosts>;
  byLanding?: ReturnType<typeof groupByLanding>;
  crmAvailable: boolean;
  recommendations: Recommendation[];
}
export async function loadCrmLeads(db: SupabaseClient, from: string, to: string): Promise<CrmLead[] | null> {
  const rows = await paged<any>((a, b) => db.from('leads').select('id,created_at,form_origin,form_name,gclid,gbraid,wbraid,campaign_id,adgroup_id,utm_source,utm_medium,consent_advertising,stage:pipeline_stages(kind,position),proposals(status,sent_at,total_value)').gte('created_at', from + 'T00:00:00-03:00').lt('created_at', new Date(Date.parse(to + 'T00:00:00Z') + 86_400_000).toISOString().slice(0, 10) + 'T00:00:00-03:00').order('created_at').range(a, b));
  if (!rows) return null;
  return rows.map(l => {
    const props: Array<{ status: string; sent_at: string | null; total_value: number | string | null }> = l.proposals ?? [];
    const won = props.filter(p => p.status === 'aceita').reduce((s, p) => s + (Number(p.total_value) || 0), 0);
    return { id: l.id, created_at: l.created_at, form_origin: l.form_origin, form_name: l.form_name, gclid: l.gclid, gbraid: l.gbraid, wbraid: l.wbraid, campaign_id: l.campaign_id, adgroup_id: l.adgroup_id, utm_source: l.utm_source, utm_medium: l.utm_medium, consent_advertising: l.consent_advertising, stage_kind: l.stage?.kind ?? null, stage_position: l.stage?.position ?? null, proposal_sent: props.some(p => !!p.sent_at || ['enviada', 'visualizada', 'em_negociacao', 'aceita'].includes(p.status)), won_value: won > 0 ? won : null } as CrmLead;
  });
}

export async function getGoogleAdsReport(db: SupabaseClient, f: ReportFilters): Promise<GoogleAdsReport> {
  const empty = { accounts: [], currency: null, lastSyncedAt: null, series: [], campaigns: [], crmAvailable: false, recommendations: [] as Recommendation[] };
  const { data: all, error } = await db.from('google_ads_accounts').select('id,customer_id,name,currency_code,brand_id,last_synced_at,is_manager,sync_enabled');
  if (error) return { ...empty, state: 'error', detail: 'Não foi possível ler as contas do Google Ads.' };
  let accounts = (all ?? []).filter(a => !a.is_manager);
  if (f.brandId) accounts = accounts.filter(a => a.brand_id === f.brandId);
  if (f.accountId) accounts = accounts.filter(a => a.id === f.accountId);
  if (!accounts.length) return { ...empty, state: (all ?? []).length ? 'no_accounts' : 'not_connected', detail: (all ?? []).length ? 'Nenhuma conta para os filtros selecionados.' : undefined };
  const ids = accounts.map(a => a.id);
  const synced = accounts.map(a => a.last_synced_at).filter(Boolean).sort().pop() ?? null;
  const currencies = [...new Set(accounts.map(a => a.currency_code).filter(Boolean))];
  const currency = currencies.length === 1 ? currencies[0]! : null;
  if (!synced) return { ...empty, accounts, state: 'not_synced', currency };

  const metricRows = await paged<MRow & { account_id: string }>((a, b) => db.from('google_ads_metrics_daily').select('account_id,level,entity_id,parent_id,metric_date,impressions,clicks,cost_micros,conversions,conversions_value').in('account_id', ids).eq('level', 'campaign').gte('metric_date', f.prevFrom).lte('metric_date', f.to).range(a, b));
  const { data: camps } = await db.from('google_ads_campaigns').select('account_id,campaign_id,name,status,channel_type,daily_budget_micros,budget_limited').in('account_id', ids);
  if (!metricRows || !camps) return { ...empty, accounts, state: 'error', currency, lastSyncedAt: synced, detail: 'Falha ao consultar métricas sincronizadas.' };

  let campaigns = camps.filter(c => c.status !== 'REMOVED');
  if (f.campaignStatus && f.campaignStatus !== 'all') campaigns = campaigns.filter(c => c.status === f.campaignStatus);
  if (f.campaignId) campaigns = campaigns.filter(c => c.campaign_id === f.campaignId);
  const allowed = new Set(campaigns.map(c => c.account_id + ':' + c.campaign_id));
  const rows = metricRows.filter(r => allowed.has(r.account_id + ':' + r.entity_id));
  const inRange = (r: MRow, a: string, b: string) => r.metric_date >= a && r.metric_date <= b;
  const cur = rows.filter(r => inRange(r, f.from, f.to)), prev = rows.filter(r => inRange(r, f.prevFrom, f.prevTo));

  const crm = await loadCrmLeads(db, f.from, f.to);
  const crmByCamp = crm ? leadsByCampaign(crm) : new Map<string, number>();
  const campaignRows: CampaignRow[] = campaigns.map(c => {
    const mine = (x: MRow[]) => x.filter((r: any) => r.account_id === c.account_id && r.entity_id === c.campaign_id);
    return { id: c.campaign_id, accountId: c.account_id, name: c.name, status: c.status, channel: c.channel_type, budgetMicros: c.daily_budget_micros, budgetLimited: c.budget_limited, current: derive(raw(mine(cur))), previous: derive(raw(mine(prev))), crmLeads: crmByCamp.get(c.campaign_id) ?? 0 };
  }).sort((a, b) => (b.current.spend ?? -1) - (a.current.spend ?? -1));

  const byDate = new Map<string, MRow[]>();
  for (const r of cur) byDate.set(r.metric_date, [...(byDate.get(r.metric_date) ?? []), r]);
  const series = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, rs]) => { const d = derive(raw(rs)); return { date, spend: d.spend, clicks: d.clicks, conversions: d.conversions }; });
  const total = derive(raw(cur)), previousTotal = derive(raw(prev));

  const googleLeads = crm ?? [];
  const counts = funnelCounts(googleLeads);
  const funnel = crm ? { ...counts, ...funnelCosts(currency === 'BRL' ? total.spend : null, counts) } : undefined;

  const daysStale = Math.floor((Date.now() - Date.parse(synced)) / 86_400_000);
  const [kw, terms] = await Promise.all([
    paged<any>((a, b) => db.from('google_ads_keywords').select('ad_group_id,criterion_id,campaign_id,text,match_type,negative').in('account_id', ids).range(a, b)),
    paged<any>((a, b) => db.from('google_ads_search_terms_daily').select('campaign_id,search_term,clicks,cost_micros,conversions').in('account_id', ids).gte('metric_date', f.from).lte('metric_date', f.to).range(a, b)),
  ]);
  const kwMetrics = await paged<any>((a, b) => db.from('google_ads_metrics_daily').select('entity_id,parent_id,clicks,cost_micros,conversions').in('account_id', ids).eq('level', 'keyword').gte('metric_date', f.from).lte('metric_date', f.to).range(a, b));
  const campName = new Map(campaigns.map(c => [c.campaign_id, c.name]));
  const kwAgg = new Map<string, RawMetrics>();
  for (const m of kwMetrics ?? []) { const k = m.parent_id + ':' + m.entity_id; kwAgg.set(k, sumRaw([kwAgg.get(k) ?? {}, { clicks: m.clicks, costMicros: m.cost_micros, conversions: m.conversions }])); }
  const termAgg = new Map<string, { campaign: string; term: string; clicks: number; cost: number; conv: number }>();
  for (const t of terms ?? []) { const k = t.campaign_id + '|' + t.search_term, v = termAgg.get(k) ?? { campaign: campName.get(t.campaign_id) ?? t.campaign_id, term: t.search_term, clicks: 0, cost: 0, conv: 0 }; v.clicks += t.clicks ?? 0; v.cost += t.cost_micros ?? 0; v.conv += Number(t.conversions ?? 0); termAgg.set(k, v); }
  const recommendations = buildRecommendations({
    currencyOk: currency === 'BRL', accountSyncedDays: daysStale,
    campaigns: campaignRows.map(c => ({ id: c.id, name: c.name, status: c.status, budgetLimited: c.budgetLimited, raw: { impressions: c.current.impressions, clicks: c.current.clicks, costMicros: c.current.spend === null ? null : Math.round(c.current.spend * 1e6), conversions: c.current.conversions, conversionsValue: c.current.conversionsValue }, crmLeads: crm ? c.crmLeads : null })),
    keywords: (kw ?? []).map(k => { const a = kwAgg.get(k.ad_group_id + ':' + k.criterion_id); return { text: k.text, campaign: campName.get(k.campaign_id) ?? k.campaign_id, matchType: k.match_type, negative: k.negative, costMicros: a?.costMicros ?? null, clicks: a?.clicks ?? null, conversions: a?.conversions ?? null }; }),
    terms: [...termAgg.values()].map(t => ({ term: t.term, campaign: t.campaign, clicks: t.clicks, costMicros: t.cost, conversions: t.conv })),
  });
  return { state: 'ready', accounts, currency, lastSyncedAt: synced, total, previousTotal, series, campaigns: campaignRows, funnel, byLanding: crm ? groupByLanding(crm) : undefined, crmAvailable: !!crm, recommendations };
}
export { changePct };

export interface CampaignDetail {
  campaign: { id: string; name: string; status: string | null; channel: string | null; bidding: string | null; budgetMicros: number | null; budgetLimited: boolean | null; accountId: string } | null;
  current: DerivedMetrics; previous: DerivedMetrics;
  series: Array<{ date: string; spend: number | null; clicks: number | null; conversions: number | null }>;
  adGroups: Array<{ id: string; name: string; status: string | null; m: DerivedMetrics }>;
  ads: Array<{ id: string; groupName: string; type: string | null; status: string | null; headlines: string[]; descriptions: string[]; url: string | null; m: DerivedMetrics }>;
  keywords: Array<{ id: string; text: string; matchType: string | null; status: string | null; negative: boolean; qs: number | null; groupName: string; m: DerivedMetrics }>;
  terms: Array<{ term: string; impressions: number | null; clicks: number | null; cost: number | null; conversions: number | null }>;
  conversions: Array<{ action: string; conversions: number | null; value: number | null }>;
  runs: Array<{ id: string; trigger: string; status: string; started_at: string; finished_at: string | null; rows_upserted: number; error: string | null }>;
  daily: Array<{ date: string } & DerivedMetrics>;
}
export async function getCampaignDetail(db: SupabaseClient, accountId: string, campaignId: string, f: Pick<ReportFilters, 'from' | 'to' | 'prevFrom' | 'prevTo'>): Promise<CampaignDetail | null> {
  const { data: c } = await db.from('google_ads_campaigns').select('campaign_id,name,status,channel_type,bidding_strategy,daily_budget_micros,budget_limited,account_id').eq('account_id', accountId).eq('campaign_id', campaignId).maybeSingle();
  if (!c) return null;
  const q = (table: string, cols: string) => db.from(table).select(cols).eq('account_id', accountId);
  const [camp, groups, ads, kws, terms, conv, runs, gm, am, km] = await Promise.all([
    paged<MRow>((a, b) => db.from('google_ads_metrics_daily').select('level,entity_id,parent_id,metric_date,impressions,clicks,cost_micros,conversions,conversions_value').eq('account_id', accountId).eq('level', 'campaign').eq('entity_id', campaignId).gte('metric_date', f.prevFrom).lte('metric_date', f.to).range(a, b)),
    q('google_ads_ad_groups', 'ad_group_id,name,status').eq('campaign_id', campaignId).then(r => r.data as any[] ?? []),
    q('google_ads_ads', 'ad_id,ad_group_id,ad_type,status,headlines,descriptions,final_urls').eq('campaign_id', campaignId).then(r => r.data as any[] ?? []),
    q('google_ads_keywords', 'criterion_id,ad_group_id,text,match_type,status,negative,quality_score').eq('campaign_id', campaignId).then(r => r.data as any[] ?? []),
    paged<any>((a, b) => db.from('google_ads_search_terms_daily').select('search_term,impressions,clicks,cost_micros,conversions').eq('account_id', accountId).eq('campaign_id', campaignId).gte('metric_date', f.from).lte('metric_date', f.to).range(a, b)),
    paged<any>((a, b) => db.from('google_ads_conversions_daily').select('conversion_action,conversions,conversions_value').eq('account_id', accountId).eq('campaign_id', campaignId).gte('metric_date', f.from).lte('metric_date', f.to).range(a, b)),
    db.from('google_ads_sync_runs').select('id,trigger,status,started_at,finished_at,rows_upserted,error').eq('account_id', accountId).order('started_at', { ascending: false }).limit(15).then(r => r.data ?? []),
    paged<MRow>((a, b) => db.from('google_ads_metrics_daily').select('level,entity_id,parent_id,metric_date,impressions,clicks,cost_micros,conversions,conversions_value').eq('account_id', accountId).eq('level', 'ad_group').eq('parent_id', campaignId).gte('metric_date', f.from).lte('metric_date', f.to).range(a, b)),
    paged<MRow>((a, b) => db.from('google_ads_metrics_daily').select('level,entity_id,parent_id,metric_date,impressions,clicks,cost_micros,conversions,conversions_value').eq('account_id', accountId).eq('level', 'ad').gte('metric_date', f.from).lte('metric_date', f.to).range(a, b)),
    paged<MRow>((a, b) => db.from('google_ads_metrics_daily').select('level,entity_id,parent_id,metric_date,impressions,clicks,cost_micros,conversions,conversions_value').eq('account_id', accountId).eq('level', 'keyword').gte('metric_date', f.from).lte('metric_date', f.to).range(a, b)),
  ]);
  const cm = camp ?? [], cur = cm.filter(r => r.metric_date >= f.from && r.metric_date <= f.to), prev = cm.filter(r => r.metric_date >= f.prevFrom && r.metric_date <= f.prevTo);
  const groupName = new Map(groups.map(g => [g.ad_group_id, g.name as string]));
  const sel = (rows: MRow[] | null, entity: string, parent?: string) => derive(raw((rows ?? []).filter(r => r.entity_id === entity && (parent === undefined || r.parent_id === parent))));
  const byDate = new Map<string, MRow[]>(); for (const r of cur) byDate.set(r.metric_date, [...(byDate.get(r.metric_date) ?? []), r]);
  const daily = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, rs]) => ({ date, ...derive(raw(rs)) }));
  const tAgg = new Map<string, { term: string; impressions: number | null; clicks: number | null; cost: number | null; conversions: number | null }>();
  for (const t of terms ?? []) { const v = tAgg.get(t.search_term) ?? { term: t.search_term, impressions: null, clicks: null, cost: null, conversions: null }; const add = (a: number | null, b: unknown) => b === null || b === undefined ? a : (a ?? 0) + Number(b); v.impressions = add(v.impressions, t.impressions); v.clicks = add(v.clicks, t.clicks); v.cost = add(v.cost, t.cost_micros === null ? null : t.cost_micros / 1e6); v.conversions = add(v.conversions, t.conversions); tAgg.set(t.search_term, v); }
  const cAgg = new Map<string, { action: string; conversions: number | null; value: number | null }>();
  for (const r of conv ?? []) { const v = cAgg.get(r.conversion_action) ?? { action: r.conversion_action, conversions: null, value: null }; if (r.conversions !== null) v.conversions = (v.conversions ?? 0) + Number(r.conversions); if (r.conversions_value !== null) v.value = (v.value ?? 0) + Number(r.conversions_value); cAgg.set(r.conversion_action, v); }
  return {
    campaign: { id: c.campaign_id, name: c.name, status: c.status, channel: c.channel_type, bidding: c.bidding_strategy, budgetMicros: c.daily_budget_micros, budgetLimited: c.budget_limited, accountId },
    current: derive(raw(cur)), previous: derive(raw(prev)),
    series: daily.map(d => ({ date: d.date, spend: d.spend, clicks: d.clicks, conversions: d.conversions })), daily,
    adGroups: groups.map(g => ({ id: g.ad_group_id, name: g.name, status: g.status, m: sel(gm, g.ad_group_id, campaignId) })),
    ads: ads.map(a => ({ id: a.ad_id, groupName: groupName.get(a.ad_group_id) ?? a.ad_group_id, type: a.ad_type, status: a.status, headlines: a.headlines ?? [], descriptions: a.descriptions ?? [], url: a.final_urls?.[0] ?? null, m: sel(am, a.ad_id, a.ad_group_id) })),
    keywords: kws.map(k => ({ id: k.criterion_id, text: k.text, matchType: k.match_type, status: k.status, negative: k.negative, qs: k.quality_score, groupName: groupName.get(k.ad_group_id) ?? k.ad_group_id, m: sel(km, k.criterion_id, k.ad_group_id) })),
    terms: [...tAgg.values()].sort((a, b) => (b.cost ?? 0) - (a.cost ?? 0)).slice(0, 100),
    conversions: [...cAgg.values()].sort((a, b) => (b.conversions ?? 0) - (a.conversions ?? 0)),
    runs: runs as CampaignDetail['runs'],
  };
}
