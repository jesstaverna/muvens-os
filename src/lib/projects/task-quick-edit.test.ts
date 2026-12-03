import {describe,expect,it} from 'vitest';
import {
  quickTaskChange,quickTaskSnapshot,
  quickTaskCanEdit,hasQuickTaskChanges
} from './task-quick-edit';

const snapshot={
  status:'em_andamento',
  assignee_id:'a5001e7c-34c5-4c15-a09d-a6aee959162c',
  due_on:'2026-12-04',priority:'alta' as const
};
describe('task quick edit validation',()=>{
  it('accepts a cleared owner and due date without affecting co-assignees',()=>{
    const changes=quickTaskChange.parse({
      assignee_id:null,due_on:null,priority:'media'
    });
    expect(changes).toEqual({assignee_id:null,due_on:null,priority:'media'});
    expect(hasQuickTaskChanges(snapshot,changes)).toBe(true);
  });
  it('rejects impossible dates, bad priorities and extra fields',()=>{
    for(const date of ['2026-02-30','2026-13-01','2026-12-1','not-a-day'])
      expect(quickTaskChange.safeParse({
        assignee_id:null,due_on:date,priority:'alta'
      }).success).toBe(false);
    expect(quickTaskChange.safeParse({
      assignee_id:null,due_on:'2026-12-04',priority:'superurgente'
    }).success).toBe(false);
    expect(quickTaskChange.safeParse({
      assignee_id:null,due_on:null,priority:'alta',status:'entregue'
    }).success).toBe(false);
  });
  it('does not pretend unchanged values were edited',()=>{
    expect(hasQuickTaskChanges(snapshot,{
      assignee_id:snapshot.assignee_id,due_on:snapshot.due_on,priority:snapshot.priority
    })).toBe(false);
  });
  it('treats delivered/cancelled tasks as read-only in the quick editor',()=>{
    expect(quickTaskCanEdit('entregue')).toBe(false);
    expect(quickTaskCanEdit('cancelada')).toBe(false);
    expect(quickTaskCanEdit('em_andamento')).toBe(true);
    expect(quickTaskSnapshot.safeParse(snapshot).success).toBe(true);
  });
});
