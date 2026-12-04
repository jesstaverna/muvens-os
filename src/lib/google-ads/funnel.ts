/** Funil Investimento → Cliques → Leads → Qualificados → Propostas → Vendas → Receita, com leads do CRM atribuídos ao Google Ads. */
export interface CrmLead {
  id: string; created_at: string; form_origin: string | null; form_name: string | null;
  gclid: string | null; gbraid: string | null; wbraid: string | null;
  campaign_id: string | null; adgroup_id: string | null; utm_source: string | null; utm_medium: string | null;
  consent_advertising: boolean | null; stage_kind: 'open' | 'won' | 'lost' | null; stage_position: number | null;
  proposal_sent: boolean; won_value: number | null;
}
const QUALIFIED_MIN_POSITION = 3; // "Qualificação" em diante (pipeline_stages.position)
const GOOGLE_MEDIUMS = /^(cpc|ppc|paid|paidsearch|search)$/i;
/** Um lead é do Google Ads se tem click id do Google OU utm_source google com mídia paga. Respeita o consentimento publicitário. */
export function isGoogleAdsLead(l: Pick<CrmLead, 'gclid' | 'gbraid' | 'wbraid' | 'utm_source' | 'utm_medium' | 'consent_advertising'>): boolean {
  if (l.consent_advertising === false) return false;
  if (l.gclid || l.gbraid || l.wbraid) return true;
  return /^google/i.test(l.utm_source ?? '') && GOOGLE_MEDIUMS.test(l.utm_medium ?? '');
}
export type LandingKey = 'criacao_sites' | 'google_meu_negocio' | 'outras';
export function landingOf(l: Pick<CrmLead, 'form_origin' | 'form_name'>): LandingKey {
  if (l.form_name === 'LP Criação de Sites') return 'criacao_sites';
  if (l.form_origin === 'gmn' || l.form_name?.toLowerCase().includes('google meu negócio')) return 'google_meu_negocio';
  return 'outras';
}
export const LANDING_LABEL: Record<LandingKey, string> = { criacao_sites: 'LP Criação de Sites', google_meu_negocio: 'LP Google Meu Negócio', outras: 'Demais landing pages' };
export interface FunnelCounts { leads: number; qualified: number; proposals: number; sales: number; revenue: number | null }
export function funnelCounts(leads: CrmLead[]): FunnelCounts {
  const g = leads.filter(isGoogleAdsLead);
  const won = g.filter(l => l.stage_kind === 'won');
  const values = won.map(l => l.won_value).filter((v): v is number => v !== null && v > 0);
  return {
    leads: g.length,
    qualified: g.filter(l => l.stage_kind === 'won' || ((l.stage_position ?? 0) >= QUALIFIED_MIN_POSITION && l.stage_kind !== 'lost')).length,
    proposals: g.filter(l => l.proposal_sent || l.stage_kind === 'won').length,
    sales: won.length,
    revenue: values.length ? values.reduce((a, b) => a + b, 0) : null,
  };
}
export function groupByLanding(leads: CrmLead[]): Record<LandingKey, FunnelCounts> {
  const out = {} as Record<LandingKey, FunnelCounts>;
  for (const k of ['criacao_sites', 'google_meu_negocio', 'outras'] as const) out[k] = funnelCounts(leads.filter(l => landingOf(l) === k));
  return out;
}
export interface FunnelCosts { cpl: number | null; cac: number | null; roi: number | null }
/** CPL/CAC/ROI só com investimento e atribuição válidos; sem vendas ou receita não inventa números. */
export function funnelCosts(spend: number | null, c: FunnelCounts): FunnelCosts {
  const ok = spend !== null && spend > 0;
  return {
    cpl: ok && c.leads > 0 ? spend / c.leads : null,
    cac: ok && c.sales > 0 ? spend / c.sales : null,
    roi: ok && c.revenue !== null && c.revenue > 0 ? ((c.revenue - spend) / spend) * 100 : null,
  };
}
export function leadsByCampaign(leads: CrmLead[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of leads.filter(isGoogleAdsLead)) if (l.campaign_id && /^\d+$/.test(l.campaign_id)) m.set(l.campaign_id, (m.get(l.campaign_id) ?? 0) + 1);
  return m;
}
