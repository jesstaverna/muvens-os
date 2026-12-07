import {beforeEach,describe,expect,it,vi} from 'vitest';

const mocks=vi.hoisted(()=>({
  requireModule:vi.fn(),
  revalidatePath:vi.fn(),
  flash:vi.fn(()=>{throw Error('Unexpected legacy page redirect');}),
}));
vi.mock('@/lib/session',()=>({
  requireModule:mocks.requireModule,flash:mocks.flash
}));
vi.mock('next/cache',()=>({revalidatePath:mocks.revalidatePath}));

import {addCommentInline,addChecklistItemInline,setTaskStatusInline,
  logTimeInline,addTaskLinkInline,moveTask} from './actions';

const taskId='d2b06899-04d0-4248-990c-393a72d5a27e';
const userId='6e6e2162-c06d-47b3-a660-a9864b783f01';
function setup(){
  const tables=new Map<string,ReturnType<typeof table>>();
  function table(){
    const t={
      update:vi.fn(),insert:vi.fn(),eq:vi.fn(),
      select:vi.fn(),maybeSingle:vi.fn()
    };
    t.update.mockReturnValue(t);
    t.eq.mockResolvedValue({error:null});
    t.insert.mockResolvedValue({error:null});
    t.select.mockReturnValue(t);
    t.maybeSingle.mockResolvedValue({data:null,error:null});
    return t;
  }
  const from=vi.fn((name:string)=>{
    if(!tables.has(name))tables.set(name,table());
    return tables.get(name)!;
  });
  mocks.requireModule.mockResolvedValue({supabase:{from},profile:{id:userId,role:'admin'}});
  return {from,tables};
}
beforeEach(()=>vi.clearAllMocks());

describe('task forms inside the contextual overlay',()=>{
  it('posts an internal comment without redirecting out of Kanban',async()=>{
    const {tables}=setup();
    const fd=new FormData();fd.set('body','Comentário de homologação');
    const result=await addCommentInline(taskId,fd);
    expect(result).toEqual({ok:true,message:'Comentário interno publicado.'});
    expect(tables.get('task_comments')?.insert).toHaveBeenCalledWith({
      task_id:taskId,author_id:userId,body:'Comentário de homologação',client_visible:false
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/projetos/tarefas/'+taskId);
    expect(mocks.flash).not.toHaveBeenCalled();
  });

  it('does not add empty checklist items',async()=>{
    const {tables}=setup();
    const result=await addChecklistItemInline(taskId,new FormData());
    expect(result.ok).toBe(false);
    expect(tables.has('task_checklist_items')).toBe(false);
  });

  it('updates task stage and returns feedback without navigating',async()=>{
    const {tables}=setup();
    const result=await setTaskStatusInline(taskId,'em_andamento',new FormData());
    expect(result.ok).toBe(true);
    expect(tables.get('tasks')?.update).toHaveBeenCalledWith({status:'em_andamento'});
    expect(tables.get('tasks')?.eq).toHaveBeenCalledWith('id',taskId);
    expect(mocks.flash).not.toHaveBeenCalled();
  });

  it('confirms the saved status before refreshing the task and board',async()=>{
    const {from,tables}=setup();
    const t=from('tasks');
    t.eq.mockReturnValue(t);
    t.maybeSingle.mockResolvedValue({data:{id:taskId,status:'em_andamento'},error:null});
    expect(await moveTask(taskId,'em_andamento')).toBeNull();
    expect(tables.get('tasks')?.select).toHaveBeenCalledWith('id,status');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/projetos');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/projetos/tarefas/'+taskId);
  });

  it('does not report success when the row was not updated',async()=>{
    const {from}=setup();
    const t=from('tasks');t.eq.mockReturnValue(t);
    t.maybeSingle.mockResolvedValue({data:null,error:null});
    expect(await moveTask(taskId,'em_andamento')).toContain('não foi movimentada');
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('validates time before saving and preserves internal feedback',async()=>{
    const {tables}=setup();
    const invalid=new FormData();invalid.set('duration','inválido');
    expect((await logTimeInline(taskId,invalid)).ok).toBe(false);
    expect(tables.has('time_entries')).toBe(false);
    const valid=new FormData();valid.set('duration','1:30');
    valid.set('worked_on','2026-12-03');
    const result=await logTimeInline(taskId,valid);
    expect(result).toEqual({ok:true,message:'Horas registradas.'});
    expect(tables.get('time_entries')?.insert).toHaveBeenCalledWith(
      expect.objectContaining({task_id:taskId,user_id:userId,minutes:90,worked_on:'2026-12-03'})
    );
  });

  it('rejects unsafe task links before inserting anything',async()=>{
    const {tables}=setup();
    const fd=new FormData();fd.set('url','javascript:alert(1)');
    const result=await addTaskLinkInline(taskId,fd);
    expect(result.ok).toBe(false);
    expect(tables.has('task_links')).toBe(false);
  });
});
