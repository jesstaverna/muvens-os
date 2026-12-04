import { derive, type RawMetrics } from './metrics';
/** Recomendações informativas. Nenhuma altera campanhas, lances, orçamentos ou anúncios. */
export type Severity = 'alta' | 'media' | 'info';
export interface Recommendation { id: string; severity: Severity; title: string; detail: string; entity?: string }
export interface CampaignInput { id: string; name: string; status: string | null; budgetLimited: boolean | null; raw: RawMetrics; crmLeads: number | null }
export interface KeywordInput { text: string; campaign: string; matchType: string | null; negative: boolean; costMicros: number | null; clicks: number | null; conversions: number | null }
export interface TermInput { term: string; campaign: string; costMicros: number | null; clicks: number | null; conversions: number | null }
export interface Thresholds { minClicks: number; minImpressionsForCtr: number; lowCtrPct: number; highCpc: number; wasteMoney: number }
export const DEFAULT_THRESHOLDS: Thresholds = { minClicks: 30, minImpressionsForCtr: 1000, lowCtrPct: 2, highCpc: 6, wasteMoney: 25 };
const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const IRRELEVANT = /\b(gr[aá]tis|gratuito|de gra[cç]a|emprego|vaga|curso|apostila|pdf|wordpress\s+gr|template|baixar|download|como fazer|tutorial|sal[aá]rio|estágio|estagio)\b/i;
export function buildRecommendations(input: { campaigns: CampaignInput[]; keywords: KeywordInput[]; terms: TermInput[]; currencyOk: boolean; accountSyncedDays: number }, t: Thresholds = DEFAULT_THRESHOLDS): Recommendation[] {
  const out: Recommendation[] = [];
  if (!input.currencyOk) return [{ id: 'moeda', severity: 'info', title: 'Moeda da conta diferente de BRL', detail: 'Valores monetários não foram interpretados em reais. Confira a moeda antes de usar custos e CPC.' }];
  for (const c of input.campaigns) {
    const d = derive(c.raw), enabled = c.status === 'ENABLED';
    if (!enabled) continue;
    if (c.budgetLimited) out.push({ id: 'orc-' + c.id, severity: 'media', title: 'Campanha com orçamento limitado', detail: 'O Google informa que o orçamento diário limitou a exibição. Avalie redistribuir verba ou ajustar a segmentação.', entity: c.name });
    if (d.clicks !== null && d.clicks >= t.minClicks && (d.conversions ?? 0) === 0 && d.conversions !== null)
      out.push({ id: 'semconv-' + c.id, severity: 'alta', title: 'Campanha com cliques e sem conversões', detail: `${d.clicks} cliques e ${brl(d.spend ?? 0)} investidos sem conversão registrada. Verifique a tag de conversão e a página de destino.`, entity: c.name });
    if (d.impressions !== null && d.impressions >= t.minImpressionsForCtr && d.ctr !== null && d.ctr < t.lowCtrPct)
      out.push({ id: 'ctr-' + c.id, severity: 'media', title: 'CTR baixo', detail: `CTR de ${d.ctr.toFixed(2).replace('.', ',')}% em ${d.impressions.toLocaleString('pt-BR')} impressões. Reveja títulos dos anúncios e correspondência das palavras-chave.`, entity: c.name });
    if (d.cpc !== null && d.clicks !== null && d.clicks >= t.minClicks && d.cpc > t.highCpc)
      out.push({ id: 'cpc-' + c.id, severity: 'media', title: 'CPC elevado', detail: `CPC médio de ${brl(d.cpc)}. Avalie qualidade das palavras-chave, negativação e estratégia de lances.`, entity: c.name });
    if (d.conversions !== null && d.conversions > 0 && c.crmLeads === 0)
      out.push({ id: 'track-' + c.id, severity: 'alta', title: 'Conversões no Google sem leads no CRM', detail: 'O Google registra conversões, mas nenhum lead chegou ao CRM com a campanha atribuída. Verifique GCLID, UTMs e o webhook das landing pages.', entity: c.name });
    if (d.conversions !== null && c.crmLeads !== null && c.crmLeads > 0 && d.conversions === 0)
      out.push({ id: 'track2-' + c.id, severity: 'media', title: 'Leads no CRM sem conversão no Google', detail: 'Há leads atribuídos à campanha, mas o Google não registrou conversões. A conversão pode não estar disparando.', entity: c.name });
  }
  for (const k of input.keywords) {
    if (k.negative || k.costMicros === null) continue;
    const spend = k.costMicros / 1e6;
    if (spend >= t.wasteMoney && k.conversions !== null && k.conversions === 0)
      out.push({ id: 'kw-' + k.campaign + k.text, severity: 'alta', title: 'Palavra-chave com gasto e sem resultado', detail: `"${k.text}" (${k.matchType ?? 'tipo n/d'}) gastou ${brl(spend)} sem conversões. Considere pausar ou refinar.`, entity: k.campaign });
  }
  const seen = new Set<string>();
  for (const s of input.terms) {
    if (!IRRELEVANT.test(s.term) || (s.clicks ?? 0) < 1 || seen.has(s.term)) continue;
    seen.add(s.term);
    out.push({ id: 'termo-' + s.term, severity: 'media', title: 'Termo de pesquisa possivelmente irrelevante', detail: `"${s.term}" gerou ${s.clicks} clique(s)${s.costMicros !== null ? ' e ' + brl(s.costMicros / 1e6) : ''}. Avalie adicionar como palavra-chave negativa.`, entity: s.campaign });
  }
  if (input.accountSyncedDays > 2) out.push({ id: 'sync', severity: 'info', title: 'Dados desatualizados', detail: `A última sincronização foi há ${input.accountSyncedDays} dias.` });
  const rank = { alta: 0, media: 1, info: 2 } as const;
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
