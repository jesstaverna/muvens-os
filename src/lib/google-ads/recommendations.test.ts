import { describe, expect, it } from 'vitest';
import { buildRecommendations } from './recommendations';
const raw = (o: Partial<{ impressions: number; clicks: number; costMicros: number; conversions: number; conversionsValue: number }>) => ({ impressions: null, clicks: null, costMicros: null, conversions: null, conversionsValue: null, ...o });
const base = { keywords: [], terms: [], currencyOk: true, accountSyncedDays: 0 };
const camp = (o: object) => ({ id: '1', name: 'C1', status: 'ENABLED', budgetLimited: false, crmLeads: null, raw: raw({}), ...o });
describe('recomendações', () => {
  it('campanha com cliques e sem conversões', () => {
    const r = buildRecommendations({ ...base, campaigns: [camp({ raw: raw({ impressions: 5000, clicks: 80, costMicros: 400e6, conversions: 0 }) })] });
    expect(r.map(x => x.id)).toContain('semconv-1');
  });
  it('conversão indisponível (null) não gera alerta de zero', () => {
    const r = buildRecommendations({ ...base, campaigns: [camp({ raw: raw({ impressions: 5000, clicks: 80, costMicros: 400e6 }) })] });
    expect(r.map(x => x.id)).not.toContain('semconv-1');
  });
  it('CTR baixo, CPC alto e orçamento limitado', () => {
    const ids = buildRecommendations({ ...base, campaigns: [camp({ budgetLimited: true, raw: raw({ impressions: 10000, clicks: 100, costMicros: 900e6, conversions: 3 }) })] }).map(x => x.id);
    expect(ids).toEqual(expect.arrayContaining(['orc-1', 'ctr-1', 'cpc-1']));
  });
  it('problema de rastreamento: conversão no Google sem lead no CRM', () => {
    expect(buildRecommendations({ ...base, campaigns: [camp({ crmLeads: 0, raw: raw({ impressions: 100, clicks: 10, costMicros: 10e6, conversions: 2 }) })] }).map(x => x.id)).toContain('track-1');
  });
  it('palavra-chave com gasto sem resultado e termo irrelevante', () => {
    const r = buildRecommendations({ ...base, campaigns: [], keywords: [{ text: 'site barato', campaign: 'C1', matchType: 'PHRASE', negative: false, costMicros: 60e6, clicks: 20, conversions: 0 }], terms: [{ term: 'curso de wordpress grátis', campaign: 'C1', clicks: 3, costMicros: 9e6, conversions: 0 }] });
    expect(r.map(x => x.id)).toEqual(expect.arrayContaining(['kw-C1site barato', 'termo-curso de wordpress grátis']));
  });
  it('pausadas são ignoradas e moeda diferente de BRL não interpreta valores', () => {
    expect(buildRecommendations({ ...base, campaigns: [camp({ status: 'PAUSED', budgetLimited: true })] })).toHaveLength(0);
    expect(buildRecommendations({ ...base, currencyOk: false, campaigns: [camp({})] })[0].id).toBe('moeda');
  });
});
