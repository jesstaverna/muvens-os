import {describe,expect,it} from 'vitest';
import {checklistPercent,summarizeTaskCardMetrics} from './task-card-metrics';

describe('Real task-card indicators',()=>{
  it('counts completed checklist entries and actual recorded minutes by task',()=>{
    const all=summarizeTaskCardMetrics(['a','b'],[
      {task_id:'a',done:true},{task_id:'a',done:false},
      {task_id:'a',done:true},{task_id:'b',done:false},
      {task_id:'not-visible',done:true}
    ],[
      {task_id:'a',minutes:90},{task_id:'a',minutes:45},
      {task_id:'b',minutes:15},{task_id:'not-visible',minutes:100}
    ]);
    expect(all.a).toEqual({checklistDone:2,checklistTotal:3,recordedMinutes:135,timeEntries:2});
    expect(checklistPercent(all.a)).toBe(67);
    expect(all.b).toEqual({checklistDone:0,checklistTotal:1,recordedMinutes:15,timeEntries:1});
    expect(checklistPercent(all.b)).toBe(0);
    expect(all['not-visible']).toBeUndefined();
  });
  it('does not treat absent checklist as 0% completed work',()=>{
    const metric=summarizeTaskCardMetrics(['empty'],[],[]).empty;
    expect(metric).toEqual({checklistDone:0,checklistTotal:0,recordedMinutes:0,timeEntries:0});
    expect(checklistPercent(metric)).toBe(null);
  });
  it('does not fabricate a timer or hours from unrecognized entries',()=>{
    const all=summarizeTaskCardMetrics(['a'],[],[
      {task_id:'a',minutes:-45},{task_id:'a',minutes:Number.NaN}
    ]);
    expect(all.a.recordedMinutes).toBe(0);
    expect(all.a.timeEntries).toBe(2);
  });
  it('handles completely empty input',()=>{
    expect(summarizeTaskCardMetrics([],[],[])).toEqual({});
  });
});
