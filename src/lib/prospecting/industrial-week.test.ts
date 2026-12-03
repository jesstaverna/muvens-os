import {describe,it,expect} from 'vitest';
import {industrialCampaigns} from './industrial';
import {industrialWeek,industrialWeekPlan,type IndustrialCampaign} from './industrial-week';
const rows=(city:string):IndustrialCampaign[]=>industrialCampaigns(city).map((c,i)=>({...c,id:city+i,status:'ativa',auto_weekly:true,last_auto_run_at:null}));
describe('industrial weekly plan',()=>{
 const monday=new Date('2026-12-07T12:00:00Z');
 it('respects Brasília week and starts in Curitiba',()=>{expect(industrialWeek(new Date('2026-12-07T02:00:00Z'))).toBe('2026-11-30T03:00:00.000Z');const p=industrialWeekPlan([...rows('Cascavel, PR'),...rows('Curitiba, PR')],monday);expect(p.city).toBe('Curitiba, PR');expect(p.selected).toHaveLength(3);});
 it('keeps the same city after a claim, without repeat queries, and rotates next week',()=>{const a=rows('Curitiba, PR'),b=rows('Colombo, PR');a[0].last_auto_run_at=monday.toISOString();expect(industrialWeekPlan([...a,...b],monday).selected).toHaveLength(2);a.forEach(c=>c.last_auto_run_at=monday.toISOString());expect(industrialWeekPlan([...a,...b],monday).selected).toHaveLength(0);expect(industrialWeekPlan([...a,...b],new Date('2026-12-14T12:00:00Z')).city).toBe('Colombo, PR');});
 it('skips paused campaigns and duplicates',()=>{const a=rows('Curitiba, PR');a[1].auto_weekly=false;expect(industrialWeekPlan([...a,{...a[0],id:'duplicate'}],monday).selected).toHaveLength(2);});
});
