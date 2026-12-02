import { describe, expect, it } from 'vitest';
import { parseGmnRequest, isGmnRequest, GMN_FORM } from './gmn-request';
import { normalizeLead } from './normalize';
import { persistedAttribution } from './attribution';

const origin = 'https://muvensagencia.com.br';
const base = {
  form_name: GMN_FORM, origem: GMN_FORM, empresa: 'Empresa Teste',
  segmento: 'Contabilidade', cidade_uf: 'Curitiba/PR', situacao_perfil: 'Não sei',
  aceite: true, site: 'https://maps.google.com/maps?private=example',
};
function normalized(body: Record<string, unknown>) {
  const p = parseGmnRequest(body, origin);
  if (!p.ok) throw new Error(p.error);
  const l = normalizeLead({nome:'Teste',email:'teste@example.com',telefone:'41999999999',...p.fields});
  if (!l) throw new Error('normalization failed');
  return l;
}
describe('GMN form attribution', () => {
  it('keeps confirmed paid Google attribution and server-side fields', () => {
    const l = normalized({...base, consent_advertising:true, gclid:'sample', gbraid:'gb',
      wbraid:'wb', utm_source:'google',utm_medium:'cpc',utm_campaign:'gmn_diagnostico_gratuito',
      utm_id:'123',adgroup_id:'456',matchtype:'e',device:'m',network:'g',
      referrer_url:'https://google.com/search?q=private'});
    expect(l.source).toBe('Google Ads');
    expect(l.website).toBeNull();
    expect(persistedAttribution(l)).toMatchObject({
      form_origin:'gmn',form_name:GMN_FORM,acquisition_brand_id:'7f12f038-a259-4287-b549-5e5e8c7f6ee9',
      gclid:'sample',gbraid:'gb',wbraid:'wb',utm_id:'123',campaign_id:'123',adgroup_id:'456',
      matchtype:'e',device:'m',network:'g',landing_page_url:origin+'/google-meu-negocio',
      referrer_url:'https://google.com',gmn_profile_url:'https://maps.google.com/maps',
      consent_advertising:true,utm_campaign:'gmn_diagnostico_gratuito',segment:'Contabilidade',
    });
  });
  it('discards click identifiers without explicit advertising consent', () => {
    const l = normalized({...base, gclid:'sample',gbraid:'gb',wbraid:'wb',fbclid:'fb'});
    expect(l.source).toBe('Tráfego Direto');
    expect(persistedAttribution(l)).toMatchObject({gclid:null,gbraid:null,wbraid:null,fbclid:null,consent_advertising:false,utm_campaign:null});
  });
  it('classifies paid UTMs independently of click-id consent', () => {
    expect(normalized({...base,utm_source:'google',utm_medium:'cpc'}).source).toBe('Google Ads');
    expect(normalized({...base,utm_source:'ig',utm_medium:'paid_social'}).source).toBe('Meta Ads');
    expect(normalized({...base,referrer_url:'https://www.google.com/search'}).source).toBe('Google Orgânico');
  });
  it('preserves the Maps profile identifier but strips unrelated query data', () => {
    const lead = normalized({...base,site:'https://maps.google.com/maps?cid=123456789&gclid=private&email=private'});
    expect(persistedAttribution(lead)).toMatchObject({gmn_profile_url:'https://maps.google.com/maps?cid=123456789'});
  });
  it('does not accept string consent or caller-provided channel or brand', () => {
    const lead = normalized({...base, consent_advertising:'true',gclid:'sample',canal_aquisicao:'Google Ads',brand_id:'invalid'});
    expect(lead.source).toBe('Tráfego Direto');
    expect(persistedAttribution(lead)).toMatchObject({gclid:null,consent_advertising:false,acquisition_brand_id:'7f12f038-a259-4287-b549-5e5e8c7f6ee9'});
  });
  it('rejects incomplete forms and invalid URLs', () => {
    expect(parseGmnRequest({...base,cidade_uf:''},origin).ok).toBe(false);
    expect(parseGmnRequest({...base,site:'https://user:pass@example.com'},origin).ok).toBe(false);
    expect(isGmnRequest({form_name:'LP Sites'})).toBe(false);
  });
  it('preserves existing first-touch sites attribution behavior', () => {
    const l=normalizeLead({nome:'Teste',email:'teste@example.com',capture_origin:'sites',utm_source:'meta'});
    if (!l) throw new Error('normalization failed');
    const p=persistedAttribution(l);
    expect(p).toMatchObject({form_origin:'sites',utm_source:'meta'});
    expect(p).not.toHaveProperty('gclid');
  });
});
