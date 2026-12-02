import {describe,it,expect} from 'vitest';
import {pilotDay,pilotTarget,validPilotLimit,validPilotScore} from './pilot-plan';
describe('pilot plan',()=>{
 it('uses local day and covers all 20 combinations in rotation',()=>{expect(pilotDay(new Date('2026-12-03T01:30:00Z'))).toBe('2026-12-02');const days=Array.from({length:20},(_,i)=>new Date(Date.UTC(2026,11,1+i)).toISOString().slice(0,10));expect(new Set(days.map(d=>JSON.stringify(pilotTarget(d)))).size).toBe(20);});
 it('bounds daily limit and threshold',()=>{expect(validPilotLimit(20)).toBe(true);expect(validPilotLimit(21)).toBe(false);expect(validPilotLimit(1.5)).toBe(false);expect(validPilotScore(60)).toBe(false);expect(validPilotScore(61)).toBe(true);});
});
