import { adsMetrics, type AdsMetrics } from './metrics';

/** Funil do formulário instantâneo de Google Meu Negócio: junta métricas da Meta (quando acessíveis) com o que o CRM registrou. */
export const GMN_CAMPAIGN_MATCH = 'Google Meu Negócio | Leads | Formulário Instantâneo';

export interface FunnelLead { ad_id: string | null; meta_ad_name: string | null; stage_position: number; stage_kind: 'open' | 'won' | 'lost'; client_id: string | null }
export interface FunnelRow { adId: string; adName: string; leads: number; qualified: number; proposals: number; clients: number }

/** Qualificado = chegou à etapa Qualificação ou além (posição ≥ 3) sem ser perdido; proposta = posição ≥ 6 (Proposta Enviada em diante); cliente = etapa ganha ou lead convertido. */
export function funnelByAd(leads: FunnelLead[]): FunnelRow[] {
  const map = new Map<string, FunnelRow>();
  for (const l of leads) {
    const key = l.ad_id ?? 'sem-anuncio';
    const row = map.get(key) ?? { adId: key, adName: l.meta_ad_name ?? 'Sem identificação do anúncio', leads: 0, qualified: 0, proposals: 0, clients: 0 };
    const won = l.stage_kind === 'won' || !!l.client_id, alive = l.stage_kind !== 'lost';
    row.leads += 1;
    if (won || (alive && l.stage_position >= 3)) row.qualified += 1;
    if (won || (alive && l.stage_position >= 6)) row.proposals += 1;
    if (won) row.clients += 1;
    if (l.meta_ad_name) row.adName = l.meta_ad_name;
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.leads - a.leads);
}

export interface AdInsight { adId: string; adName: string; metrics: AdsMetrics }
/** null = a Meta não devolveu o dado (indisponível); 0 = a Meta devolveu zero. Nunca confundir os dois. */
export function insightFrom(row: Record<string, unknown>): AdInsight | null {
  const id = typeof row.ad_id === 'string' && /^\d{1,32}$/.test(row.ad_id) ? row.ad_id : null;
  return id ? { adId: id, adName: typeof row.ad_name === 'string' ? row.ad_name : id, metrics: adsMetrics(row) } : null;
}
export function costPerClient(spend: number | undefined, clients: number): number | null {
  return spend === undefined ? null : clients > 0 ? spend / clients : null;
}
