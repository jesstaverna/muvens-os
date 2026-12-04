/** Converte linhas GAQL (JSON camelCase da API REST) em registros do Supabase. Funções puras. */
type Row = Record<string, any>;
const int = (v: unknown): number | null => { if (v === undefined || v === null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? Math.round(n) : null; };
const dec = (v: unknown): number | null => { if (v === undefined || v === null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const str = (v: unknown): string | null => typeof v === 'string' && v ? v : null;
const idStr = (v: unknown): string | null => (typeof v === 'string' || typeof v === 'number') && /^\d+$/.test(String(v)) ? String(v) : null;
const metricsOf = (m: Row = {}) => ({ impressions: int(m.impressions), clicks: int(m.clicks), cost_micros: int(m.costMicros), conversions: dec(m.conversions), conversions_value: dec(m.conversionsValue), all_conversions: dec(m.allConversions) });
const date = (r: Row) => str(r.segments?.date);

export function mapCampaign(account: string, r: Row) {
  const id = idStr(r.campaign?.id); if (!id) return null;
  const reasons: string[] = r.campaign?.primaryStatusReasons ?? [];
  return { account_id: account, campaign_id: id, name: str(r.campaign?.name) ?? 'Campanha ' + id, status: str(r.campaign?.status), serving_status: str(r.campaign?.servingStatus), channel_type: str(r.campaign?.advertisingChannelType), bidding_strategy: str(r.campaign?.biddingStrategyType), daily_budget_micros: int(r.campaignBudget?.amountMicros), budget_limited: reasons.length ? reasons.includes('BUDGET_CONSTRAINED') : (r.campaign?.primaryStatus ? false : null), updated_at: new Date().toISOString() };
}
export function mapAdGroup(account: string, r: Row) {
  const id = idStr(r.adGroup?.id), c = idStr(r.campaign?.id); if (!id || !c) return null;
  return { account_id: account, ad_group_id: id, campaign_id: c, name: str(r.adGroup?.name) ?? 'Grupo ' + id, status: str(r.adGroup?.status), updated_at: new Date().toISOString() };
}
export function mapAd(account: string, r: Row) {
  const id = idStr(r.adGroupAd?.ad?.id), g = idStr(r.adGroup?.id), c = idStr(r.campaign?.id); if (!id || !g || !c) return null;
  const rsa = r.adGroupAd?.ad?.responsiveSearchAd ?? {};
  const texts = (a: Row[] | undefined) => (a ?? []).map(x => str(x?.text)).filter((x): x is string => !!x);
  return { account_id: account, ad_id: id, ad_group_id: g, campaign_id: c, ad_type: str(r.adGroupAd?.ad?.type), status: str(r.adGroupAd?.status), headlines: texts(rsa.headlines), descriptions: texts(rsa.descriptions), final_urls: (r.adGroupAd?.ad?.finalUrls ?? []).filter((u: unknown) => typeof u === 'string'), updated_at: new Date().toISOString() };
}
export function mapKeyword(account: string, r: Row) {
  const k = r.adGroupCriterion, id = idStr(k?.criterionId), g = idStr(r.adGroup?.id), c = idStr(r.campaign?.id), text = str(k?.keyword?.text); if (!id || !g || !c || !text) return null;
  return { account_id: account, ad_group_id: g, criterion_id: id, campaign_id: c, text, match_type: str(k?.keyword?.matchType), status: str(k?.status), negative: k?.negative === true, quality_score: int(k?.qualityInfo?.qualityScore), updated_at: new Date().toISOString() };
}
type Level = 'account' | 'campaign' | 'ad_group' | 'ad' | 'keyword';
export function mapMetric(account: string, level: Level, r: Row) {
  const d = date(r); if (!d) return null;
  let entity = '', parent = '';
  if (level === 'campaign') entity = idStr(r.campaign?.id) ?? '';
  if (level === 'ad_group') { entity = idStr(r.adGroup?.id) ?? ''; parent = idStr(r.campaign?.id) ?? ''; }
  if (level === 'ad') { entity = idStr(r.adGroupAd?.ad?.id) ?? ''; parent = idStr(r.adGroup?.id) ?? ''; }
  if (level === 'keyword') { entity = idStr(r.adGroupCriterion?.criterionId) ?? ''; parent = idStr(r.adGroup?.id) ?? ''; }
  if (level !== 'account' && !entity) return null;
  const { all_conversions, ...m } = metricsOf(r.metrics);
  return { account_id: account, level, entity_id: entity, parent_id: parent, metric_date: d, ...m, all_conversions, search_budget_lost_impression_share: level === 'campaign' ? dec(r.metrics?.searchBudgetLostImpressionShare) : null, synced_at: new Date().toISOString() };
}
export function mapConversion(account: string, r: Row) {
  const c = idStr(r.campaign?.id), d = date(r), a = str(r.segments?.conversionActionName); if (!c || !d || !a) return null;
  return { account_id: account, campaign_id: c, conversion_action: a, metric_date: d, conversions: dec(r.metrics?.conversions), conversions_value: dec(r.metrics?.conversionsValue), synced_at: new Date().toISOString() };
}
export function mapSearchTerm(account: string, r: Row) {
  const c = idStr(r.campaign?.id), g = idStr(r.adGroup?.id), d = date(r), t = str(r.searchTermView?.searchTerm); if (!c || !g || !d || !t) return null;
  const m = r.metrics ?? {};
  return { account_id: account, campaign_id: c, ad_group_id: g, search_term: t.slice(0, 300), metric_date: d, impressions: int(m.impressions), clicks: int(m.clicks), cost_micros: int(m.costMicros), conversions: dec(m.conversions), synced_at: new Date().toISOString() };
}
export function mapCustomer(r: Row) {
  const c = r.customer ?? r.customerClient; const id = idStr(c?.id); if (!id || id.length !== 10) return null;
  return { customer_id: id, name: str(c?.descriptiveName), currency_code: str(c?.currencyCode), time_zone: str(c?.timeZone), is_manager: c?.manager === true, status: str(c?.status) };
}
/** Remove duplicatas pela chave (o Postgres rejeita duas linhas iguais no mesmo upsert). */
export function dedupe<T extends Record<string, unknown>>(rows: T[], keys: string[]): T[] {
  const m = new Map<string, T>(); for (const r of rows) m.set(keys.map(k => String(r[k])).join('|'), r); return [...m.values()];
}
