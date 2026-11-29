import { describe, expect, it } from 'vitest';
import { normalizeLead } from './normalize';
import { parseSitesRequest, sitesMetadata, sitesTriage, SITES_SERVICE } from './sites-request';

const form = { form_name: 'LP Sites', origem: 'LP Sites', modalidade: 'Criar um site', prazo: 'Assim que possível', orcamento: 'R$ 4.500–7.000' };
describe('LP Sites intake', () => {
  it('preserves the existing diagnostic form', () => {
    expect(parseSitesRequest({ origem: 'Diagnóstico gratuito', prazo: 'agora' })).toEqual({ kind: 'diagnostic' });
  });
  it('recognizes site requests and preserves the exact project budget', () => {
    const parsed = parseSitesRequest(form);
    expect(parsed.kind).toBe('sites');
    if (parsed.kind !== 'sites') throw new Error('expected site request');
    const lead = normalizeLead({ nome: 'Teste', email: 'teste@example.com', servico: SITES_SERVICE, source: 'Instagram Ads', campaign_name: 'sites', ...sitesMetadata(parsed.fields) });
    expect(lead?.interest).toBe('Desenvolvimento de sites');
    expect(lead?.source).toBe('Instagram Ads');
    expect(lead?.extra).toMatchObject({ origem_formulario: 'LP Sites', segmento: 'Contabilidade', modalidade: 'Criar um site', prazo: 'Assim que possível', orcamento: 'R$ 4.500–7.000', triagem_sugerida: 'Prioritário' });
  });
  it('rejects missing or invalid project details', () => {
    expect(parseSitesRequest({ ...form, orcamento: '' }).kind).toBe('invalid');
    expect(parseSitesRequest({ ...form, prazo: 'outro' }).kind).toBe('invalid');
  });
  it('does not infer purchase readiness from an undefined or ambiguous budget', () => {
    expect(sitesTriage({ ...form, orcamento: 'Indefinido' })).toBe('A qualificar');
    expect(sitesTriage({ ...form, orcamento: 'Até R$ 4.500' })).toBe('A qualificar');
    expect(sitesTriage({ ...form, prazo: 'Ainda estou planejando' })).toBe('Planejamento');
  });
});
