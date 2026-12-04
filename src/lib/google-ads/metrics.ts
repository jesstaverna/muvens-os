/** Métricas derivadas do Google Ads. Valores indisponíveis (null) nunca viram zero; divisão por zero → null. */
export interface RawMetrics { impressions: number | null; clicks: number | null; costMicros: number | null; conversions: number | null; conversionsValue: number | null }
export interface DerivedMetrics {
  spend: number | null; impressions: number | null; clicks: number | null;
  ctr: number | null; cpc: number | null; cpm: number | null;
  conversions: number | null; conversionRate: number | null; costPerConversion: number | null;
  conversionsValue: number | null; roas: number | null;
}
const num = (v: unknown): number | null => { if (v === null || v === undefined || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const div = (a: number | null, b: number | null): number | null => a === null || b === null || b <= 0 ? null : a / b;
export const microsToMoney = (m: number | null): number | null => m === null ? null : m / 1_000_000;

export function emptyRaw(): RawMetrics { return { impressions: null, clicks: null, costMicros: null, conversions: null, conversionsValue: null }; }
/** Soma linhas preservando "indisponível": só vira número se ao menos uma linha tiver valor. */
export function sumRaw(rows: Array<Partial<Record<keyof RawMetrics, unknown>>>): RawMetrics {
  const out = emptyRaw();
  for (const r of rows) for (const k of Object.keys(out) as Array<keyof RawMetrics>) {
    const v = num(r[k]); if (v !== null) out[k] = (out[k] ?? 0) + v;
  }
  return out;
}
export function derive(raw: RawMetrics): DerivedMetrics {
  const spend = microsToMoney(raw.costMicros);
  const value = raw.conversionsValue;
  return {
    spend, impressions: raw.impressions, clicks: raw.clicks,
    ctr: div(raw.clicks, raw.impressions) === null ? null : (raw.clicks! / raw.impressions!) * 100,
    cpc: div(spend, raw.clicks),
    cpm: div(spend, raw.impressions) === null ? null : (spend! / raw.impressions!) * 1000,
    conversions: raw.conversions,
    conversionRate: div(raw.conversions, raw.clicks) === null ? null : (raw.conversions! / raw.clicks!) * 100,
    costPerConversion: div(spend, raw.conversions),
    conversionsValue: value,
    // ROAS só com valor de conversão realmente reportado (> 0) e investimento positivo.
    roas: value !== null && value > 0 ? div(value, spend) : null,
  };
}
/** Variação percentual; null quando não comparável (anterior ausente ou zero). */
export function changePct(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}
export type Availability = 'ok' | 'zero' | 'unavailable' | 'not_synced';
/** Diferencia métrica zerada de indisponível e de ainda não sincronizada. */
export function availability(value: number | null, synced: boolean): Availability {
  if (!synced) return 'not_synced';
  if (value === null) return 'unavailable';
  return value === 0 ? 'zero' : 'ok';
}

export type AdsPeriodKey = 'today' | 'yesterday' | '7' | '14' | '30' | '90' | 'custom';
export const ADS_PERIODS: AdsPeriodKey[] = ['today', 'yesterday', '7', '14', '30', '90', 'custom'];
export function parsePeriod(v: unknown): AdsPeriodKey { return ADS_PERIODS.includes(v as AdsPeriodKey) ? (v as AdsPeriodKey) : '30'; }
const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const valid = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(s + 'T00:00:00Z');
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
};
export function todayIn(tz: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
/** Janela do período e janela anterior de mesmo tamanho. "7/14/30/90" terminam ontem (dia completo). */
export function periodRange(period: AdsPeriodKey, tz = 'America/Sao_Paulo', since?: string, until?: string, now = new Date()) {
  const today = todayIn(tz, now), t = Date.parse(today + 'T00:00:00Z');
  let from: string, to: string;
  if (period === 'today') { from = to = today; }
  else if (period === 'yesterday') { from = to = iso(t - DAY); }
  else if (period === 'custom') {
    if (!valid(since) || !valid(until) || since > until || until > today || Date.parse(until) - Date.parse(since) > 365 * DAY) return null;
    from = since; to = until;
  } else { const n = Number(period); from = iso(t - n * DAY); to = iso(t - DAY); }
  const len = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  const prevTo = iso(Date.parse(from) - DAY), prevFrom = iso(Date.parse(from) - len * DAY);
  return { from, to, prevFrom, prevTo, days: len, today };
}
export const MAX_SYNC_BACKFILL_DAYS = 90;
