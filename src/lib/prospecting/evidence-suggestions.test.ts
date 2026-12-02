import {describe,it,expect} from 'vitest';
import {suggestEvidence,mergeSuggestedEvidence} from './evidence-suggestions';
import {readScoreEvidence,opportunityScore} from './commercial-score';
import {analyzeHtml,unreachable} from './analysis';
describe('evidence suggestions',()=>{
 it('uses observed site signals, never unavailable website or missing site as proof',()=>{
 const p={analyzed_at:'2026-12-02',analysis:{site:analyzeHtml('<html><head><title>Teste</title></head></html>','https://example.com')}};
 expect(suggestEvidence(p).find(x=>x.key==='digital')?.points).toBe(21);
 expect(suggestEvidence({...p,analysis:{site:unreachable('timeout')}})).toEqual([]);
 expect(suggestEvidence({analyzed_at:'2026-12-02',website:null})).toEqual([]);
 });
 it('fills only empty dimensions and never claims full score or intent',()=>{
 const old=readScoreEvidence({digital:12,evidence:'Avaliação manual confirmada.'});
 const {evidence,added}=mergeSuggestedEvidence(old,[{key:'digital',points:21,reason:'Site observado.'},{key:'contact',points:5,reason:'Telefone registrado.'}]);
 expect(evidence.digital).toBe(12);expect(evidence.contact).toBe(5);expect(added.length).toBe(1);expect(opportunityScore(evidence).score).toBeNull();expect(evidence.budget).toBe(false);
 });
});
