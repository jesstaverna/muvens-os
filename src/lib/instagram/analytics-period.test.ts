import { describe,it,expect } from 'vitest';
import { analyticsWindow,analyticsDays,changePercent,rankedPosts } from './analytics-period';
describe('analytics periods',()=>{
 it('uses equal adjacent complete UTC periods',()=>{const now=new Date('2026-11-29T12:00:00Z');const current=analyticsWindow(7,0,now),previous=analyticsWindow(7,1,now);expect(current.since).toBe('2026-11-22');expect(current.until).toBe('2026-11-28');expect(previous.end.toISOString()).toBe(current.start.toISOString());});
 it('never substitutes missing metrics or divides by zero',()=>{expect(changePercent(0,10)).toBe(-100);expect(changePercent(10,0)).toBeUndefined();expect(changePercent(undefined,10)).toBeUndefined();expect(analyticsDays('99')).toBe(28);});
 it('ranks only posts with both real counters',()=>{expect(rankedPosts([{likes:99},{likes:4,comments:1},{likes:2,comments:10}])).toEqual([{likes:2,comments:10},{likes:4,comments:1}]);});
});
