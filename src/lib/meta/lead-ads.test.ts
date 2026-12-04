import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { approachMessage, formInScope, leadgenChanges, metaLeadToRaw, readableAnswer, validSignature, whatsappLink, META_GMN_FORM_NAME } from './lead-ads';
import { normalizeLead } from '@/lib/leads/normalize';
import { persistedAttribution } from '@/lib/leads/attribution';
import { formLeadNotification } from '@/lib/leads/form-notifications';

const graph = {
  id: '4455667788990011', created_time: '2026-12-03T14:05:00+0000', ad_id: '120001', ad_name: 'E01 | Dor | Visibilidade no Google', adset_id: '120002', adset_name: 'Negócios locais 25-60',
  campaign_id: '120003', campaign_name: 'MUVENS | Google Meu Negócio | Leads | Formulário Instantâneo', form_id: '998877', platform: 'ig',
  field_data: [
    { name: 'full_name', values: ['Maria Souza'] }, { name: 'company_name', values: ['Souza Contabilidade'] }, { name: 'phone_number', values: ['+5541999998888'] },
    { name: 'Cidade e estado', values: ['Curitiba/PR'] }, { name: 'Sua empresa possui um perfil no Google?', values: ['sim,_mas_recebo_poucos_contatos'] }, { name: 'Qual é o segmento da sua empresa?', values: ['Contabilidade'] },
  ],
};

describe('Meta Lead Ads → CRM', () => {
  it('valida a assinatura do webhook', () => {
    const body = '{"a":1}', sig = 'sha256=' + createHmac('sha256', 's3').update(body).digest('hex');
    expect(validSignature(body, sig, 's3')).toBe(true);
    expect(validSignature(body, sig, 'outro')).toBe(false);
    expect(validSignature(body, null, 's3')).toBe(false);
  });
  it('extrai só eventos leadgen com IDs numéricos', () => {
    const body = { entry: [{ id: '10', changes: [{ field: 'leadgen', value: { leadgen_id: '123', form_id: '9', page_id: '10', created_time: 1 } }, { field: 'feed', value: { leadgen_id: '5' } }, { field: 'leadgen', value: { leadgen_id: '../x' } }] }] };
    expect(leadgenChanges(body)).toEqual([{ leadgenId: '123', pageId: '10', formId: '9', createdTime: 1 }]);
  });
  it('mapeia o lead e grava campos próprios de rastreamento', () => {
    const l = normalizeLead(metaLeadToRaw(graph, { formName: META_GMN_FORM_NAME }));
    if (!l) throw new Error('normalização falhou');
    expect(l).toMatchObject({ name: 'Maria Souza', company: 'Souza Contabilidade', phone: '+5541999998888', source: 'Meta Ads', interest: 'Google Meu Negócio', campaign: graph.campaign_name, ad: graph.ad_name });
    expect(persistedAttribution(l)).toMatchObject({
      form_origin: 'meta_gmn', capture_channel: 'Formulário instantâneo', meta_lead_id: graph.id, meta_form_id: '998877', form_name: META_GMN_FORM_NAME,
      campaign_id: '120003', meta_campaign_name: graph.campaign_name, adset_id: '120002', meta_adset_name: 'Negócios locais 25-60', ad_id: '120001', meta_ad_name: graph.ad_name,
      segment: 'Contabilidade', cidade_uf: 'Curitiba/PR', situacao_perfil: 'Sim, mas recebo poucos contatos', meta_platform: 'Instagram', acquisition_brand_id: '7f12f038-a259-4287-b549-5e5e8c7f6ee9',
      conversion_at: '2026-12-03T14:05:00.000Z', utm_source: 'meta',
    });
  });
  it('rejeita lead sem ID válido e não vaza campos brutos nas observações', () => {
    expect(metaLeadToRaw({ ...graph, id: 'abc' })).toBeNull();
    const l = normalizeLead(metaLeadToRaw(graph))!;
    expect(Object.keys(l.extra).some((k) => k.includes('sua_empresa'))).toBe(false);
  });
  it('notifica a equipe com título da Meta', () => {
    const l = normalizeLead(metaLeadToRaw(graph))!;
    expect(formLeadNotification(l, 'lead-1', 'user-1')?.title).toContain('Meta Ads');
  });
  it('só aceita o formulário oficial', () => {
    expect(formInScope('1', META_GMN_FORM_NAME, '')).toBe(true);
    expect(formInScope('2164390577617620', null, '')).toBe(true);
    expect(formInScope('1', 'MUVENS | Diagnóstico Google Meu Negócio | V01.1', '')).toBe(true);
    expect(formInScope('1', 'MUVENS | Diagnóstico Google Meu Negócio | V01 copy', '')).toBe(false);
    expect(formInScope('1', 'Outro formulário', '')).toBe(false);
    expect(formInScope('7', null, '7, 8')).toBe(true);
    expect(formInScope('9', META_GMN_FORM_NAME, '7,8')).toBe(false);
  });
  it('monta link de WhatsApp e mensagem de abordagem', () => {
    expect(whatsappLink('(41) 99999-8888', 'oi')).toBe('https://wa.me/5541999998888?text=oi');
    expect(whatsappLink('123', 'oi')).toBeNull();
    expect(approachMessage('Maria Souza', 'Souza Contabilidade')).toContain('Olá, Maria! Tudo bem? Aqui é da MUVENS Agência.');
    expect(readableAnswer('ainda_não_tenho')).toBe('Ainda não tenho');
  });
});

it('combina cidade e estado separados no formulário da Meta',()=>{const r=metaLeadToRaw({...graph,field_data:[{name:'city',values:['Pinhais']},{name:'state',values:['PR']}]});expect(r?.cidade_uf).toBe('Pinhais/PR');});
