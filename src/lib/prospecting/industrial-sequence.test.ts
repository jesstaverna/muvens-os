import {describe,it,expect} from 'vitest';
import {advanceSequence,sequenceState,readIndustrialSequence} from './industrial-sequence';
describe('industrial assisted sequence',()=>{
 const start=new Date('2026-12-07T12:00:00Z');const s=advanceSequence(null,'initial','whatsapp',false,start)!;
 it('does not advance before due date or when blocked',()=>{expect(sequenceState(s,false,new Date('2026-12-09T12:00:00Z'))).toBe('waiting');expect(advanceSequence(s,'followup3','',true,new Date('2026-12-10T12:00:00Z'))).toBeNull();});
 it('allows one follow-up at each due date and skips overdue D+3 at D+7',()=>{const d3=new Date('2026-12-10T12:00:00Z');const next=advanceSequence(s,'followup3','',false,d3)!;expect(advanceSequence(next,'followup3','',false,d3)).toBeNull();const d7=new Date('2026-12-14T12:00:00Z');expect(sequenceState(s,false,d7)).toBe('followup7');expect(sequenceState(advanceSequence(next,'followup7','',false,d7),false,d7)).toBe('complete');});
 it('persists and stops',()=>{expect(readIndustrialSequence({industrialSequence:s})).toEqual(s);expect(sequenceState(advanceSequence(s,'stop','',true,start),false,start)).toBe('stopped');});
});
