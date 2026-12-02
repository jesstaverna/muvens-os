import {beforeEach,describe,expect,it,vi} from 'vitest';

const mocks=vi.hoisted(()=>({
  requireModule:vi.fn(),
  revalidatePath:vi.fn(),
}));
vi.mock('@/lib/session',()=>({requireModule:mocks.requireModule}));
vi.mock('next/cache',()=>({revalidatePath:mocks.revalidatePath}));

import {assignEditorialOwner} from './editorial-owner-actions';

const activityId='8a459c26-c56e-4508-9a4b-781247ed361d';
const personId='59ea0470-1f78-42ac-a456-a9b0eb69a8e6';
const previousId='8f51fa48-95db-4e27-9caa-4748e70a0307';
const planId='faa64499-52e2-44fd-9688-83a06a34b23a';

function setup({
  role='admin',active=true,personFound=true,saved=true
}:{
  role?:string;active?:boolean;personFound?:boolean;saved?:boolean;
}={}){
  const personQuery={
    select:vi.fn(),eq:vi.fn(),is:vi.fn(),in:vi.fn(),maybeSingle:vi.fn(),
  };
  personQuery.select.mockReturnValue(personQuery);
  personQuery.eq.mockReturnValue(personQuery);
  personQuery.is.mockReturnValue(personQuery);
  personQuery.in.mockReturnValue(personQuery);
  personQuery.maybeSingle.mockResolvedValue({data:personFound?{id:personId}:null,error:null});

  const updateQuery={
    update:vi.fn(),eq:vi.fn(),is:vi.fn(),select:vi.fn(),maybeSingle:vi.fn(),
  };
  updateQuery.update.mockReturnValue(updateQuery);
  updateQuery.eq.mockReturnValue(updateQuery);
  updateQuery.is.mockReturnValue(updateQuery);
  updateQuery.select.mockReturnValue(updateQuery);
  updateQuery.maybeSingle.mockResolvedValue({data:saved?{id:activityId}:null,error:null});

  const from=vi.fn((table:string)=>{
    if(table==='profiles')return personQuery;
    if(table==='marketing_activities')return updateQuery;
    throw Error('Unexpected table: '+table);
  });
  mocks.requireModule.mockResolvedValue({supabase:{from},profile:{role,active}});
  return {from,personQuery,updateQuery};
}

beforeEach(()=>{vi.clearAllMocks();});

describe('assignEditorialOwner',()=>{
  it('bloqueia edição para perfis não administrativos e inativos',async()=>{
    const staff=setup({role:'designer'});
    expect(await assignEditorialOwner(activityId,null,personId)).toEqual({
      ok:false,message:'Somente a administração pode atribuir conteúdos.'
    });
    expect(staff.from).not.toHaveBeenCalled();
    const disabled=setup({active:false});
    expect((await assignEditorialOwner(activityId,null,personId)).ok).toBe(false);
    expect(disabled.from).not.toHaveBeenCalled();
  });

  it('só permite atribuir integrante interno, ativo e de função autorizada',async()=>{
    const {personQuery,updateQuery}=setup();
    const result=await assignEditorialOwner(activityId,null,personId);
    expect(result.ok).toBe(true);
    expect(personQuery.eq).toHaveBeenCalledWith('active',true);
    expect(personQuery.is).toHaveBeenCalledWith('client_id',null);
    expect(personQuery.in).toHaveBeenCalledWith('role',['admin','comercial','designer','trafego']);
    expect(updateQuery.update).toHaveBeenCalledWith({editorial_owner_id:personId});
    expect(updateQuery.eq).toHaveBeenCalledWith('plan_id',planId);
    expect(updateQuery.eq).toHaveBeenCalledWith('kind','conteudo');
    expect(updateQuery.is).toHaveBeenCalledWith('editorial_owner_id',null);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/marketing');
  });

  it('não atribui pessoas ausentes ou desativadas',async()=>{
    const {updateQuery}=setup({personFound:false});
    const result=await assignEditorialOwner(activityId,null,personId);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('integrante ativo');
    expect(updateQuery.update).not.toHaveBeenCalled();
  });

  it('não sobrescreve uma atribuição alterada por outra sessão',async()=>{
    const {updateQuery}=setup({saved:false});
    const result=await assignEditorialOwner(activityId,previousId,null);
    expect(updateQuery.eq).toHaveBeenCalledWith('editorial_owner_id',previousId);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('outra sessão');
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('não aceita identificadores inválidos',async()=>{
    const {from}=setup();
    const result=await assignEditorialOwner('não é uuid',null,personId);
    expect(result.ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });
});
