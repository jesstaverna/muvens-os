import {describe,it,expect} from 'vitest';
import {consultativeDrafts} from './consultative-drafts';
import {analyzeHtml,unreachable} from './analysis';
describe('Abordagens consultivas',()=>{
 it('does not create a draft from failed or unknown analysis',()=>{expect(consultativeDrafts({name:'A',website:'https://a.test',site:unreachable('timeout'),analyzed:true})).toEqual([]);expect(consultativeDrafts({name:'A',analyzed:false})).toEqual([]);});
 it('asks rather than assumes a missing website',()=>{const r=consultativeDrafts({name:'A',analyzed:true});expect(r[0].body).toContain('Vocês já possuem um site próprio?');expect(r[0].body).not.toContain('não têm site');});
 it('uses a verified signal and one CTA',()=>{const s=analyzeHtml('<title>A</title><h1>A</h1>','https://a.test');const r=consultativeDrafts({name:'A',website:'https://a.test',site:s,analyzed:true});expect(r[0].body).toContain('Meta viewport não encontrado');expect(r[0].body).toContain('Posso enviar?');});
});
