import { describe, expect, it } from 'vitest';
import { funnelCosts, funnelCounts, groupByLanding, isGoogleAdsLead, landingOf, leadsByCampaign, type CrmLead } from './funnel';

const lead = (o: Partial<CrmLead> = {}): CrmLead => ({ id: 'x', created_at: '2026-12-01', form_origin: 'other', form_name: 'LP Criação de Sites', gclid: 'g1', gbraid: null, wbraid: null, campaign_id: '123', adgroup_id: null, utm_source: 'google', utm_medium: 'cpc', consent_advertising: true, stage_kind: 'open', stage_position: 1, proposal_sent: false, won_value: null, ...o });
describe('atribuição', () => {
  it('reconhece GCLID e utm google pago', () => {
    expect(isGoogleAdsLead(lead())).toBe(true);
    expect(isGoogleAdsLead(lead({ gclid: null }))).toBe(true);
    expect(isGoogleAdsLead(lead({ gclid: null, utm_medium: 'organic' }))).toBe(false);
    expect(isGoogleAdsLead(lead({ gclid: null, utm_source: 'meta' }))).toBe(false);
  });
  it('sem consentimento publicitário não é atribuído', () => { expect(isGoogleAdsLead(lead({ consent_advertising: false }))).toBe(false); });
  it('separa landing pages', () => {
    expect(landingOf({ form_origin: 'other', form_name: 'LP Criação de Sites' })).toBe('criacao_sites');
    expect(landingOf({ form_origin: 'gmn', form_name: null })).toBe('google_meu_negocio');
    expect(landingOf({ form_origin: 'sites', form_name: 'LP Sites' })).toBe('outras');
  });
});
describe('funil', () => {
  const leads = [lead(), lead({ stage_position: 3 }), lead({ stage_position: 6, proposal_sent: true }), lead({ stage_kind: 'won', stage_position: 8, proposal_sent: true, won_value: 3000 }), lead({ stage_kind: 'lost', stage_position: 9 }), lead({ gclid: null, utm_source: 'meta' })];
  it('conta etapas do funil só para leads Google', () => {
    expect(funnelCounts(leads)).toEqual({ leads: 5, qualified: 3, proposals: 2, sales: 1, revenue: 3000 });
  });
  it('receita é null sem vendas valoradas', () => { expect(funnelCounts([lead()]).revenue).toBeNull(); });
  it('CPL/CAC/ROI exigem base válida', () => {
    const c = funnelCounts(leads);
    expect(funnelCosts(1000, c)).toEqual({ cpl: 200, cac: 1000, roi: 200 });
    expect(funnelCosts(1000, funnelCounts([lead()]))).toEqual({ cpl: 1000, cac: null, roi: null });
    expect(funnelCosts(null, c)).toEqual({ cpl: null, cac: null, roi: null });
    expect(funnelCosts(0, c).cpl).toBeNull();
  });
  it('agrupa por landing e por campanha', () => {
    expect(groupByLanding(leads).criacao_sites.leads).toBe(5);
    expect(leadsByCampaign(leads).get('123')).toBe(5);
  });
});
