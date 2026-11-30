import { describe,it,expect } from 'vitest';
import { adsRange,classifyCampaign } from './period';
describe('Ad reporting periods',()=>{
 it('uses account timezone rather than UTC',()=>{const now=new Date('2026-11-30T01:00:00Z');expect(adsRange('today','America/Sao_Paulo',undefined,undefined,now)).toEqual({since:'2026-11-29',until:'2026-11-29'});expect(adsRange('7','America/Sao_Paulo',undefined,undefined,now)).toEqual({since:'2026-11-22',until:'2026-11-28'});});
 it('rejects invalid, future and overlong custom periods',()=>{const now=new Date('2026-11-30T12:00:00Z');expect(adsRange('custom','UTC','2026-02-30','2026-11-30',now)).toBeNull();expect(adsRange('custom','UTC','2026-11-30','2026-12-01',now)).toBeNull();expect(adsRange('custom','UTC','2026-01-01','2026-11-30',now)).toBeNull();});
 it('does not confuse paused or expired with active',()=>{expect(classifyCampaign('PAUSED',undefined)).toBe('paused');expect(classifyCampaign('ACTIVE','2026-11-01T00:00:00Z',Date.parse('2026-11-30'))).toBe('ended');expect(classifyCampaign('IN_PROCESS',undefined)).toBe('other');});
});
