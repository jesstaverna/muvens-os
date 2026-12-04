import { describe,it,expect } from 'vitest';
import { parseQuoteRequest, QUOTE_FORM } from './quote-request';
const base={form_name:QUOTE_FORM,nome:'Pessoa Teste',empresa:'Empresa Teste',email:'teste@example.com',telefone:'',modalidade:'Site novo',orcamento:'R$ 3.500 a R$ 6.000'};
const origin='https://muvensagencia.com.br';
describe('LP Criação de Sites',()=>{
 it('aceita email ou telefone',()=>{expect(parseQuoteRequest(base,origin).ok).toBe(true);expect(parseQuoteRequest({...base,email:'',telefone:'41999999999'},origin).ok).toBe(true);expect(parseQuoteRequest({...base,email:'',telefone:''},origin).ok).toBe(false)});
 it('recusa modalidade inválida',()=>expect(parseQuoteRequest({...base,modalidade:'outro'},origin).ok).toBe(false));
 it('não conserva identificadores de clique sem consentimento',()=>{const r=parseQuoteRequest({...base,gclid:'test',utm_source:'google',utm_medium:'cpc'},origin);expect(r.ok&&r.fields.quote_gclid).toBe('');expect(r.ok&&r.fields.source).toBe('Google Ads')});
 it('conserva identificação de campanha e clique consentido',()=>{const r=parseQuoteRequest({...base,gclid:'test',campaign_id:'123',consent_advertising:true},origin);expect(r.ok&&r.fields.quote_gclid).toBe('test');expect(r.ok&&r.fields.quote_campaign_id).toBe('123')});
});
