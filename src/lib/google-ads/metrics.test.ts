import { describe, expect, it } from 'vitest';
import { availability, changePct, derive, periodRange, sumRaw } from './metrics';

describe('derive', () => {
  it('calcula métricas a partir de micros', () => {
    const d = derive({ impressions: 1000, clicks: 50, costMicros: 100_000_000, conversions: 5, conversionsValue: 500 });
    expect(d).toMatchObject({ spend: 100, ctr: 5, cpc: 2, cpm: 100, conversionRate: 10, costPerConversion: 20, roas: 5 });
  });
  it('divisões sem base viram null, não zero', () => {
    const d = derive({ impressions: 0, clicks: 0, costMicros: 0, conversions: 0, conversionsValue: 0 });
    expect(d.ctr).toBeNull(); expect(d.cpc).toBeNull(); expect(d.costPerConversion).toBeNull(); expect(d.roas).toBeNull();
    expect(d.spend).toBe(0); expect(d.clicks).toBe(0);
  });
  it('métricas ausentes permanecem indisponíveis', () => {
    const d = derive({ impressions: null, clicks: null, costMicros: null, conversions: null, conversionsValue: null });
    expect(Object.values(d).every(v => v === null)).toBe(true);
  });
  it('ROAS exige valor de conversão positivo', () => {
    expect(derive({ impressions: 10, clicks: 1, costMicros: 5_000_000, conversions: 1, conversionsValue: 0 }).roas).toBeNull();
  });
});
describe('sumRaw', () => {
  it('soma e preserva null quando nenhuma linha tem valor', () => {
    const s = sumRaw([{ clicks: 3, costMicros: null }, { clicks: '4' as never, costMicros: null }]);
    expect(s.clicks).toBe(7); expect(s.costMicros).toBeNull();
  });
});
describe('changePct / availability', () => {
  it('variação só com base positiva', () => {
    expect(changePct(150, 100)).toBe(50); expect(changePct(5, 0)).toBeNull(); expect(changePct(null, 10)).toBeNull();
  });
  it('diferencia zero, indisponível e não sincronizado', () => {
    expect(availability(0, true)).toBe('zero'); expect(availability(null, true)).toBe('unavailable'); expect(availability(5, false)).toBe('not_synced'); expect(availability(5, true)).toBe('ok');
  });
});
describe('periodRange', () => {
  const now = new Date('2026-12-04T15:00:00Z');
  it('7 dias termina ontem e a janela anterior tem o mesmo tamanho', () => {
    const r = periodRange('7', 'America/Sao_Paulo', undefined, undefined, now)!;
    expect(r).toMatchObject({ from: '2026-11-27', to: '2026-12-03', prevFrom: '2026-11-20', prevTo: '2026-11-26', days: 7 });
  });
  it('hoje e ontem', () => {
    expect(periodRange('today', 'America/Sao_Paulo', undefined, undefined, now)).toMatchObject({ from: '2026-12-04', to: '2026-12-04', prevFrom: '2026-12-03' });
    expect(periodRange('yesterday', 'America/Sao_Paulo', undefined, undefined, now)).toMatchObject({ from: '2026-12-03', to: '2026-12-03' });
  });
  it('personalizado valida datas e futuro', () => {
    expect(periodRange('custom', 'America/Sao_Paulo', '2026-11-01', '2026-11-10', now)).toMatchObject({ days: 10 });
    expect(periodRange('custom', 'America/Sao_Paulo', '2026-11-10', '2026-11-01', now)).toBeNull();
    expect(periodRange('custom', 'America/Sao_Paulo', '2026-11-01', '2027-01-01', now)).toBeNull();
    expect(periodRange('custom', 'America/Sao_Paulo', '2026-13-01', '2026-11-01', now)).toBeNull();
  });
});
