import { describe, expect, it } from 'vitest';
import { costPerClient, funnelByAd, insightFrom } from './gmn-funnel';

const lead = (ad: string | null, pos: number, kind: 'open' | 'won' | 'lost' = 'open', client: string | null = null) => ({ ad_id: ad, meta_ad_name: ad ? 'Anúncio ' + ad : null, stage_position: pos, stage_kind: kind, client_id: client });
describe('funil GMN por anúncio', () => {
  it('conta leads, qualificados, propostas e clientes por anúncio', () => {
    const rows = funnelByAd([lead('1', 1), lead('1', 3), lead('1', 6), lead('1', 9, 'lost'), lead('2', 8, 'won'), lead(null, 1)]);
    expect(rows.find((r) => r.adId === '1')).toMatchObject({ leads: 4, qualified: 2, proposals: 1, clients: 0 });
    expect(rows.find((r) => r.adId === '2')).toMatchObject({ leads: 1, qualified: 1, proposals: 1, clients: 1 });
    expect(rows.find((r) => r.adId === 'sem-anuncio')?.leads).toBe(1);
  });
  it('diferencia zero de indisponível', () => {
    expect(insightFrom({ ad_id: '9', ad_name: 'A', spend: '0' })?.metrics.spend).toBe(0);
    expect(insightFrom({ ad_id: '9', ad_name: 'A' })?.metrics.spend).toBeUndefined();
    expect(insightFrom({ ad_id: 'x' })).toBeNull();
    expect(costPerClient(100, 0)).toBeNull();
    expect(costPerClient(100, 2)).toBe(50);
    expect(costPerClient(undefined, 2)).toBeNull();
  });
});
