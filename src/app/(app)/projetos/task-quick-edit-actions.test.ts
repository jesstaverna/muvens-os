import {beforeEach,describe,expect,it,vi} from 'vitest';

const mock=vi.hoisted(()=>({requireModule:vi.fn(),revalidatePath:vi.fn()}));
vi.mock('@/lib/session',()=>({requireModule:mock.requireModule}));
vi.mock('next/cache',()=>({revalidatePath:mock.revalidatePath}));
import {updateTaskFromCard} from './task-quick-edit-actions';

const id='2a0a9b5a-4fba-4efe-b879-32133c0202ad';
const person='d3018b31-b39b-4160-86d5-0b570880d188';
const original={
  status:'em_andamento',
  assignee_id:null,
  due_on:'2026-12-04',
  priority:'media' as const
};
const changed={
  assignee_id:person,
  due_on:'2026-12-08',
  priority:'alta' as const
};

function setup({role='admin',active=true,client_id=null,personValid=true,updated=true,writeError=null}:{
  role?:string;active?:boolean;client_id?:string|null;personValid?:boolean;
  updated?:boolean;writeError?:{code:string;message:string}|null
}={}){
  const personQuery={
    select:vi.fn(),eq:vi.fn(),is:vi.fn(),in:vi.fn(),maybeSingle:vi.fn()
  };
  personQuery.select.mockReturnValue(personQuery);
  personQuery.eq.mockReturnValue(personQuery);
  personQuery.is.mockReturnValue(personQuery);
  personQuery.in.mockReturnValue(personQuery);
  personQuery.maybeSingle.mockResolvedValue({
    data:personValid?{id:person}:null,error:null
  });
  const taskQuery={
    update:vi.fn(),eq:vi.fn(),neq:vi.fn(),is:vi.fn(),select:vi.fn(),maybeSingle:vi.fn()
  };
  taskQuery.update.mockReturnValue(taskQuery);
  taskQuery.eq.mockReturnValue(taskQuery);
  taskQuery.neq.mockReturnValue(taskQuery);
  taskQuery.is.mockReturnValue(taskQuery);
  taskQuery.select.mockReturnValue(taskQuery);
  taskQuery.maybeSingle.mockResolvedValue({data:updated?{id}:null,error:writeError});
  const from=vi.fn((table:string)=>{
    if(table==='profiles')return personQuery;
    if(table==='tasks')return taskQuery;
    throw Error('Unexpected table: '+table);
  });
  mock.requireModule.mockResolvedValue({profile:{role,active,client_id},supabase:{from}});
  return {personQuery,taskQuery,from};
}
beforeEach(()=>vi.clearAllMocks());

describe('quick update task from Kanban',()=>{
  it('limits writes to active internal staff roles',async()=>{
    const {from}=setup({role:'financeiro'});
    expect((await updateTaskFromCard(id,original,changed)).ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
    const other=setup({client_id:person});
    expect((await updateTaskFromCard(id,original,changed)).ok).toBe(false);
    expect(other.from).not.toHaveBeenCalled();
  });

  it('checks new owners are active internal people',async()=>{
    const {personQuery,taskQuery}=setup();
    expect((await updateTaskFromCard(id,original,changed)).ok).toBe(true);
    expect(personQuery.eq).toHaveBeenCalledWith('active',true);
    expect(personQuery.is).toHaveBeenCalledWith('client_id',null);
    expect(personQuery.in).toHaveBeenCalledWith('role',['admin','comercial','designer','trafego']);
    expect(taskQuery.update).toHaveBeenCalledWith(changed);
    expect(mock.revalidatePath).toHaveBeenCalledWith('/projetos');
    expect(mock.revalidatePath).toHaveBeenCalledWith('/projetos/tarefas/'+id);
  });

  it('rejects inactive or unknown assignees without touching tasks',async()=>{
    const {taskQuery}=setup({personValid:false});
    const res=await updateTaskFromCard(id,original,changed);
    expect(res.ok).toBe(false);
    expect(res.message).toContain('integrante interno');
    expect(taskQuery.update).not.toHaveBeenCalled();
  });

  it('can change a deadline without rejecting an unchanged former staff owner',async()=>{
    const {personQuery,taskQuery}=setup({personValid:false});
    const old={...original,assignee_id:person};
    const next={assignee_id:person,due_on:'2026-12-07',priority:old.priority};
    const result=await updateTaskFromCard(id,old,next);
    expect(result.ok).toBe(true);
    expect(personQuery.select).not.toHaveBeenCalled();
    expect(taskQuery.update).toHaveBeenCalledWith(next);
  });

  it('allows clearing the main owner and deadline while preserving other task fields',async()=>{
    const {taskQuery}=setup();
    const previous={...original,assignee_id:person};
    const changes={assignee_id:null,due_on:null,priority:'media' as const};
    expect((await updateTaskFromCard(id,previous,changes)).ok).toBe(true);
    expect(taskQuery.update).toHaveBeenCalledWith(changes);
    expect(taskQuery.eq).toHaveBeenCalledWith('assignee_id',person);
    expect(taskQuery.eq).toHaveBeenCalledWith('due_on','2026-12-04');
    expect(taskQuery.neq).toHaveBeenCalledWith('status','entregue');
    expect(taskQuery.neq).toHaveBeenCalledWith('status','cancelada');
  });

  it('uses a database compare-and-set to prevent stale edits',async()=>{
    const {taskQuery}=setup({updated:false});
    const res=await updateTaskFromCard(id,original,changed);
    expect(taskQuery.eq).toHaveBeenCalledWith('status','em_andamento');
    expect(taskQuery.eq).toHaveBeenCalledWith('priority','media');
    expect(taskQuery.is).toHaveBeenCalledWith('assignee_id',null);
    expect(taskQuery.eq).toHaveBeenCalledWith('due_on','2026-12-04');
    expect(res.ok).toBe(false);
    expect(res.message).toContain('outra sessão');
    expect(mock.revalidatePath).not.toHaveBeenCalled();
  });

  it('rejects invalid dates and protected task states',async()=>{
    const {from}=setup();
    expect((await updateTaskFromCard(id,original,{...changed,due_on:'2026-02-30'})).ok).toBe(false);
    expect((await updateTaskFromCard(id,{...original,status:'entregue'},changed)).ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });

  it('does nothing when metadata is unchanged',async()=>{
    const {from}=setup();
    const res=await updateTaskFromCard(id,original,{
      assignee_id:original.assignee_id,
      due_on:original.due_on,
      priority:original.priority
    });
    expect(res.ok).toBe(true);
    expect(from).not.toHaveBeenCalled();
  });

  it('returns a permission-safe message for a failed RLS update',async()=>{
    setup({writeError:{code:'42501',message:'secret database details'}});
    const res=await updateTaskFromCard(id,original,changed);
    expect(res).toEqual({ok:false,message:'Você não tem permissão para editar esta tarefa.'});
    expect(mock.revalidatePath).not.toHaveBeenCalled();
  });
});
