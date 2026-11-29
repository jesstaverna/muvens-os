import { describe,it,expect } from 'vitest';
import { adsMetrics } from './metrics';
describe('Meta Ads metrics',()=>{
 it('derives rates from actual counters and does not add overlapping leads',()=>{
 const m=adsMetrics({spend:'20',impressions:'1000',clicks:'10',actions:[{action_type:'lead',value:'2'},{action_type:'onsite_conversion.lead_grouped',value:'2'}]});
 expect(m).toMatchObject({spend:20,ctr:1,cpc:2,cpm:20,leads:2,cpl:10});
 });
 it('keeps unavailable metrics distinct from zero',()=>{expect(adsMetrics({spend:'0',clicks:'0',impressions:'100'})).toMatchObject({spend:0,clicks:0,ctr:0,cpc:undefined,leads:undefined,cpl:undefined});});
});
