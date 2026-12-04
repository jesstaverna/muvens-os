import {describe,it,expect} from 'vitest';
import {industrialCampaigns,industrialQualification,industrialDrafts,isIndustrialCampaign,type IndustrialEvidence} from './industrial';
const all:IndustrialEvidence={b2b:'yes',independent:'yes',size:'yes',instagram:'yes',followers:'yes',visual:'yes',bio:'yes',landing:'yes',ads:'yes',decisionMaker:'yes',contact:'yes'};
describe('Radar Industrial',()=>{
 it('creates three paused-for-scheduling presets, with a combined candidate cap of 30',()=>{const c=industrialCampaigns('Curitiba, PR');expect(c).toHaveLength(3);expect(c.reduce((n,x)=>n+x.max_results,0)).toBe(30);expect(c.every(x=>!x.auto_weekly&&isIndustrialCampaign(x.name))).toBe(true);expect(()=>industrialCampaigns('outra')).toThrow();});
 it('does not qualify unknown Meta evidence or excluded companies',()=>{expect(industrialQualification(all)).toEqual({status:'qualificado',score:10});expect(industrialQualification({...all,ads:'unknown'})).toEqual({status:'pendente',score:8});expect(industrialQualification({...all,size:'no'}).status).toBe('fora do perfil');});
 it('only generates texts with verified fact and observation and bounds invite length',()=>{expect(industrialDrafts('Empresa','','x')).toEqual([]);const d=industrialDrafts('a'.repeat(200),'b'.repeat(300),'c'.repeat(300));expect(d).toHaveLength(5);expect(d[0].text).toBe('Olá, tudo bem?');expect(d[2].text).toBe('Olá, tudo bem?');expect(d[0].text.length).toBeLessThanOrEqual(300);expect(d.slice(1).every(x=>x.text.split('\n').length<=5)).toBe(true);});
});
