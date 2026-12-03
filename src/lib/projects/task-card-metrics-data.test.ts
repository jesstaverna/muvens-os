import {describe,it,expect,vi} from 'vitest';
import type {SupabaseClient} from '@supabase/supabase-js';
import {loadTaskCardMetrics} from './task-card-metrics-data';

type Row={id:string;task_id:string;done?:boolean;minutes?:number};
function mockDb(checklist:Row[],time:Row[],fail=false){
  const tables={task_checklist_items:checklist,time_entries:time};
  const calls:{table:string;start:number;end:number}[]=[];
  const from=vi.fn((table:'task_checklist_items'|'time_entries')=>{
    const q={
      select:vi.fn(),in:vi.fn(),order:vi.fn(),range:vi.fn()
    };
    q.select.mockReturnValue(q);
    q.in.mockReturnValue(q);
    q.order.mockReturnValue(q);
    q.range.mockImplementation(async(start:number,end:number)=>{
      calls.push({table,start,end});
      if(fail&&table==='time_entries')return {data:null,error:{message:'permission denied'}};
      return {data:tables[table].slice(start,end+1).map(({id,...row})=>row),error:null};
    });
    return q;
  });
  return {db:{from} as unknown as SupabaseClient,from,calls};
}
describe('task-card metric loading with RLS session',()=>{
  it('loads observed checklists and hours without a service-role client',async()=>{
    const {db,from}=mockDb(
      [{id:'1',task_id:'a',done:true},{id:'2',task_id:'a',done:false}],
      [{id:'1',task_id:'a',minutes:120}]
    );
    const data=await loadTaskCardMetrics(db,['a','b']);
    expect(data?.a).toEqual({checklistDone:1,checklistTotal:2,recordedMinutes:120,timeEntries:1});
    expect(data?.b).toEqual({checklistDone:0,checklistTotal:0,recordedMinutes:0,timeEntries:0});
    expect(from).toHaveBeenCalledWith('task_checklist_items');
    expect(from).toHaveBeenCalledWith('time_entries');
  });

  it('paginates more than 500 rows rather than silently losing checklist entries',async()=>{
    const rows=Array.from({length:502},(_,i)=>({id:String(i).padStart(5,'0'),task_id:'a',done:i<300}));
    const {db,calls}=mockDb(rows,[]);
    const data=await loadTaskCardMetrics(db,['a']);
    expect(data?.a.checklistTotal).toBe(502);
    expect(data?.a.checklistDone).toBe(300);
    expect(calls.filter(c=>c.table==='task_checklist_items').map(c=>c.start)).toEqual([0,500]);
  });

  it('does not masquerade RLS or query failures as an empty task log',async()=>{
    const {db}=mockDb([],[],true);
    expect(await loadTaskCardMetrics(db,['a'])).toBe(null);
  });

  it('skips external data calls for an empty board',async()=>{
    const {db,from}=mockDb([],[]);
    expect(await loadTaskCardMetrics(db,[])).toEqual({});
    expect(from).not.toHaveBeenCalled();
  });
});
