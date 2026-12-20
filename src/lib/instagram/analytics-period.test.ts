import { describe,it,expect } from 'vitest';
import { analyticsWindow,analyticsDays,changePercent,rankedPosts,parseFollowerMovement } from './analytics-period';
describe('analytics periods',()=>{
 it('uses equal adjacent complete UTC periods',()=>{const now=new Date('2026-11-29T12:00:00Z');const current=analyticsWindow(7,0,now),previous=analyticsWindow(7,1,now);expect(current.since).toBe('2026-11-22');expect(current.until).toBe('2026-11-28');expect(previous.end.toISOString()).toBe(current.start.toISOString());});
 it('never substitutes missing metrics or divides by zero',()=>{expect(changePercent(0,10)).toBe(-100);expect(changePercent(10,0)).toBeUndefined();expect(changePercent(undefined,10)).toBeUndefined();expect(analyticsDays('99')).toBe(28);});
 it('ranks only posts with both real counters',()=>{expect(rankedPosts([{likes:99},{likes:4,comments:1},{likes:2,comments:10}])).toEqual([{likes:2,comments:10},{likes:4,comments:1}]);});
});

describe('follower movement',()=>{
 const payload=(rows:unknown[])=>({data:[{name:'follows_and_unfollows',total_value:{breakdowns:[{dimension_keys:['follow_type'],results:rows}]}}]});
 const row=(label:string,value:unknown)=>({dimension_values:[label],value});
 it('separates gains and losses by exact category',()=>{
  expect(parseFollowerMovement(payload([row('NON_FOLLOWER',3),row('FOLLOWER',7)]))).toEqual({follows:7,unfollows:3,net:4});
 });
 it('keeps an explicitly returned zero but not a missing value',()=>{
  expect(parseFollowerMovement(payload([row('FOLLOWER',0)]))).toEqual({follows:0,unfollows:undefined,net:undefined});
  expect(parseFollowerMovement({data:[]})).toEqual({});
 });
 it('does not claim net movement with unknown or invalid buckets',()=>{
  expect(parseFollowerMovement(payload([row('FOLLOWER',9),row('NON_FOLLOWER',3),row('UNKNOWN',2)])).net).toBeUndefined();
  expect(parseFollowerMovement(payload([row('FOLLOWER',9),row('NON_FOLLOWER',-2)])).unfollows).toBeUndefined();
  expect(parseFollowerMovement(payload([row('FOLLOWER',1),row('FOLLOWER',1)])).follows).toBeUndefined();
 });
 it('rejects unexpected metric or dimension',()=>{
  expect(parseFollowerMovement({data:[{name:'reach',total_value:{breakdowns:[{dimension_keys:['follow_type'],results:[row('FOLLOWER',2)]}]}}]})).toEqual({});
 });
});
