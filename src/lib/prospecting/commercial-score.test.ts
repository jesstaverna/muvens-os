import {describe,it,expect} from 'vitest';
import {readScoreEvidence,opportunityScore,leadScore,scoreEvidenceSchema} from './commercial-score';
const e=readScoreEvidence({digital:30,commercial:20,regional:15,maturity:8,contact:10,evidence:'Fontes e evidências verificadas.'});
describe('Commercial scoring',()=>{
 it('does not classify incomplete evidence',()=>{expect(opportunityScore(readScoreEvidence({})).score).toBeNull();expect(opportunityScore({...e,regional:null}).known).toBe(80);});
 it('qualifies strictly above 60',()=>{expect(opportunityScore(e).score).toBe(83);expect(opportunityScore({...e,digital:7}).label).toBe('Morna');expect(opportunityScore({...e,digital:8}).label).toBe('Qualificada');});
 it('requires evidence and valid bounds',()=>{expect(scoreEvidenceSchema.safeParse({digital:35}).success).toBe(false);expect(scoreEvidenceSchema.safeParse({...e,digital:36}).success).toBe(false);});
 it('requires declared interest for hot leads',()=>{const v=readScoreEvidence({diagnostic:true,proposal:true,budget:true,decider:true,evidence:'Solicitação e orçamento confirmados.'});expect(leadScore(v,'unknown','now').hot).toBe(false);expect(leadScore(v,'interested','now').hot).toBe(true);expect(leadScore(v,'not_interested','now').hot).toBe(false);});
});
