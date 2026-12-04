import {describe,it,expect} from 'vitest';
import {applySiteEvidence,pageText} from './industrial-agent';
import {emptyIndustrialReview} from './industrial-review';
import {analyzeHtml} from './analysis';
const url='https://empresa.com.br/';
describe('industrial agent evidence',()=>{
 it('records explicit own count and commercial source, not speculative negatives',()=>{
  const site=analyzeHtml('<h1>Empresa</h1>',url);
  site.industrialPages=[{url,text:'Fabricamos máquinas industriais em Curitiba. Contamos com 75 colaboradores.'}];
  site.contacts=[{email:'comercial@empresa.com.br',kind:'comercial',page:url}];
  const r=applySiteEvidence(null,site,url,'Curitiba, PR');
  expect(r.criteria.size.value).toBe('yes');expect(r.criteria.b2b.value).toBe('yes');expect(r.criteria.contact.value).toBe('yes');
  expect(r.criteria.ads.value).toBe('unknown');expect(r.criteria.followers.value).toBe('unknown');expect(r.criteria.landing.value).toBe('unknown');
 });
 it('preserves explicit review, ignores redirected third-party sites',()=>{
  const saved=emptyIndustrialReview();saved.criteria.size={value:'no',source:url,note:'Faixa acima do limite'};saved.employees='500';
  const site=analyzeHtml('',url);site.industrialPages=[{url,text:'Contamos com 75 colaboradores.'}];
  expect(applySiteEvidence(saved,site,url,'Curitiba').employees).toBe('500');
  expect(applySiteEvidence(null,{...site,finalUrl:'https://other.com'},url,'Curitiba').criteria.size.value).toBe('unknown');
 });
 it('removes scripts and ignores vague counts',()=>{
  expect(pageText('<script>fake</script><p>Texto</p>')).toBe('Texto');
  const site=analyzeHtml('',url);site.industrialPages=[{url,text:'Já atendemos 1000 colaboradores de nossos clientes.'}];
  expect(applySiteEvidence(null,site,url,'Curitiba').criteria.size.value).toBe('unknown');
 });
});
