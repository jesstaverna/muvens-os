import { describe, expect, it } from 'vitest';
import { dedupe, mapAd, mapCampaign, mapConversion, mapKeyword, mapMetric, mapSearchTerm } from './mappers';
import { classifyError } from './client';
const A = 'acc-1';
describe('mapeamento GAQL', () => {
  it('campanha e orçamento limitado', () => {
    expect(mapCampaign(A, { campaign: { id: '9', name: 'X', status: 'ENABLED', primaryStatusReasons: ['BUDGET_CONSTRAINED'] }, campaignBudget: { amountMicros: '30000000' } })).toMatchObject({ campaign_id: '9', daily_budget_micros: 30000000, budget_limited: true });
    expect(mapCampaign(A, { campaign: { name: 'sem id' } })).toBeNull();
  });
  it('métricas preservam ausência e zero', () => {
    const m = mapMetric(A, 'campaign', { campaign: { id: '9' }, segments: { date: '2026-12-01' }, metrics: { impressions: '0', clicks: '0', costMicros: '0' } })!;
    expect(m).toMatchObject({ entity_id: '9', impressions: 0, clicks: 0, cost_micros: 0, conversions: null });
    expect(mapMetric(A, 'campaign', { segments: { date: '2026-12-01' }, metrics: {} })).toBeNull();
    expect(mapMetric(A, 'account', { segments: { date: '2026-12-01' }, metrics: { clicks: '2' } })).toMatchObject({ entity_id: '', clicks: 2 });
  });
  it('anúncio, palavra-chave, conversão e termo', () => {
    expect(mapAd(A, { adGroupAd: { ad: { id: '5', finalUrls: ['https://x.com'], responsiveSearchAd: { headlines: [{ text: 'T1' }], descriptions: [{ text: 'D1' }] } } }, adGroup: { id: '2' }, campaign: { id: '9' } })).toMatchObject({ ad_id: '5', headlines: ['T1'], final_urls: ['https://x.com'] });
    expect(mapKeyword(A, { adGroupCriterion: { criterionId: '7', keyword: { text: 'criação de sites', matchType: 'PHRASE' }, negative: false, qualityInfo: { qualityScore: 7 } }, adGroup: { id: '2' }, campaign: { id: '9' } })).toMatchObject({ text: 'criação de sites', quality_score: 7 });
    expect(mapConversion(A, { campaign: { id: '9' }, segments: { date: '2026-12-01', conversionActionName: 'Lead | LP Criação de Sites' }, metrics: { conversions: 2 } })).toMatchObject({ conversion_action: 'Lead | LP Criação de Sites', conversions: 2 });
    expect(mapSearchTerm(A, { campaign: { id: '9' }, adGroup: { id: '2' }, searchTermView: { searchTerm: 'site para contador' }, segments: { date: '2026-12-01' }, metrics: { clicks: '3', costMicros: '4500000' } })).toMatchObject({ clicks: 3, cost_micros: 4500000 });
  });
  it('dedupe mantém uma linha por chave', () => { expect(dedupe([{ a: 1, v: 1 }, { a: 1, v: 2 }, { a: 2, v: 3 }], ['a'])).toEqual([{ a: 1, v: 2 }, { a: 2, v: 3 }]); });
});
describe('tratamento de erros da API', () => {
  it('classifica autenticação, permissão, cota e transitórios sem vazar detalhes', () => {
    expect(classifyError(401, {}).kind).toBe('auth');
    expect(classifyError(403, { error: { status: 'PERMISSION_DENIED' } }).kind).toBe('permission');
    expect(classifyError(429, {}).kind).toBe('quota');
    expect(classifyError(200, { error: { details: [{ errors: [{ errorCode: { quotaError: 'RESOURCE_EXHAUSTED' } }] }] } }).kind).toBe('quota');
    expect(classifyError(503, {}).kind).toBe('transient');
    expect(classifyError(400, { error: { message: 'Consulta inválida' } })).toMatchObject({ kind: 'invalid', message: 'Consulta inválida' });
  });
});
