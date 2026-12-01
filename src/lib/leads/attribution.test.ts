import { describe, expect, it } from 'vitest';
import { creativeLabel, persistedAttribution, publicAttribution } from './attribution';
import { normalizeLead } from './normalize';
const origin = 'https://muvensagencia.com.br';
describe('first-touch site attribution', () => {
  it('uses the explicit form name, never merely a legacy origin', () => {
    expect(publicAttribution({form_name:'LP Sites'}, origin, 'sites').form_origin).toBe('sites');
    expect(publicAttribution({origem:'LP Sites'}, origin, 'sites').form_origin).toBe('other');
    expect(publicAttribution({}, origin, 'diagnostic').form_origin).toBe('diagnostico');
  });
  it('reads explicit UTMs first, falls back to the page, and strips other query values', () => {
    const a = publicAttribution({form_name:'LP Sites',utm_source:'meta',page_url:origin+'/sites?utm_source=ig&utm_content=e01_indicacoes&other=secret#foo'}, origin, 'sites');
    expect(a).toMatchObject({utm_source:'meta',utm_content:'e01_indicacoes',landing_page_url:origin+'/sites'});
    expect(publicAttribution({page_url:'https://example.com/sites?utm_content=e01_indicacoes'},origin,'sites').utm_content).toBeNull();
  });
  it('persists brand and separate fields for a normalized public lead', () => {
    const l = normalizeLead({nome:'Teste',email:'teste@example.com',capture_origin:'sites',utm_source:'meta',utm_medium:'paid_social',campaign_name:'sites_contabilidade',ad_name:'e01_indicacoes',utm_term:'teste',fbclid:'test-id',pagina:origin+'/sites'})!;
    expect(persistedAttribution(l)).toMatchObject({form_origin:'sites',acquisition_brand_id:'7f12f038-a259-4287-b549-5e5e8c7f6ee9',utm_source:'meta',utm_medium:'paid_social',utm_campaign:'sites_contabilidade',utm_content:'e01_indicacoes',utm_term:'teste',fbclid:'test-id',landing_page_url:origin+'/sites'});
    expect(persistedAttribution(normalizeLead({nome:'Manual'})!)).toEqual({});
  });
  it('maps only known creatives and preserves unknown identifiers', () => {
    expect(creativeLabel('e01_indicacoes')).toContain('E01');
    expect(creativeLabel('e02_modernizacao')).toContain('E02');
    expect(creativeLabel('e03_oferta_direta')).toContain('E03');
    expect(creativeLabel('v01_autoridade')).toContain('V01');
    expect(creativeLabel('other')).toBe('other');
  });
});
