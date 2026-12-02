import {describe,it,expect} from 'vitest';
import {crmQuestionnaireScores} from './crm-score';
describe('crm questionnaire score',()=>{it('does not fabricate unresponded scores or promote scores below 70',()=>{const q={lead_id:'a',score:69,fit:'quente',answered_at:'2026-12-02'};const m=crmQuestionnaireScores([q,{...q,lead_id:'b',score:70},{...q,lead_id:'c',answered_at:null}]);expect(m.get('a')?.priority).toBe(false);expect(m.get('b')?.priority).toBe(true);expect(m.has('c')).toBe(false);});});
