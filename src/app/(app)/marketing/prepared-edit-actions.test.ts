import {beforeEach,describe,expect,it,vi} from 'vitest';

const mocks=vi.hoisted(()=>({
  requireModule:vi.fn(),
  flash:vi.fn(),
  revalidatePath:vi.fn(),
  createAdminClient:vi.fn(),
}));
vi.mock('@/lib/session',()=>({requireModule:mocks.requireModule,flash:mocks.flash}));
vi.mock('next/cache',()=>({revalidatePath:mocks.revalidatePath}));
vi.mock('@/lib/supabase/admin',()=>({createAdminClient:mocks.createAdminClient}));

import {updatePreparedPublication} from './prepared-edit-actions';

const id='0b469c22-c8e3-4232-b8f0-ccf4570ee301';
const activityId='f77b1627-9985-4c64-aac3-d48d91f54338';
const updatedAt='2026-12-02T14:20:21.435678+00:00';
const record={
  id,activity_id:activityId,brand:'muvens',platform:'instagram',
  state:'prepared',armed_at:null as string|null,claimed_at:null as string|null,
  container_id:null as string|null,child_container_ids:[] as string[],
  published_media_id:null as string|null,updated_at:updatedAt,
};

function query(){
  const q={
    select:vi.fn(),eq:vi.fn(),is:vi.fn(),update:vi.fn(),maybeSingle:vi.fn()
  };
  q.select.mockReturnValue(q);
  q.eq.mockReturnValue(q);
  q.is.mockReturnValue(q);
  q.update.mockReturnValue(q);
  return q;
}
function setup({
  role='admin',row=record,activityFound=true,updated=true
}:{
  role?:string;row?:typeof record;activityFound?:boolean;updated?:boolean;
}={}){
  const read=query();
  read.maybeSingle.mockResolvedValue({data:row,error:null});
  const write=query();
  write.maybeSingle.mockResolvedValue({data:updated?{id}:null,error:null});
  const activity=query();
  activity.maybeSingle.mockResolvedValue({data:activityFound?{id:activityId}:null,error:null});
  const adminFrom=vi.fn()
    .mockReturnValueOnce(read)
    .mockReturnValueOnce(write);
  mocks.createAdminClient.mockReturnValue({from:adminFrom});
  const userFrom=vi.fn().mockReturnValue(activity);
  mocks.requireModule.mockResolvedValue({profile:{role,active:true},supabase:{from:userFrom}});
  return {read,write,activity,adminFrom,userFrom};
}
function payload(mode='manual'){
  const fd=new FormData();
  fd.set('mode',mode);
  fd.set('caption','Legenda final de teste');
  return fd;
}
beforeEach(()=>{
  vi.clearAllMocks();
  mocks.flash.mockImplementation((_path:string,kind:string,msg:string)=>{
    throw new Error('REDIRECT '+kind+': '+msg);
  });
});

describe('updatePreparedPublication: guards and side effects',()=>{
  it('blocks non-admin users before touching privileged queue access',async()=>{
    const {adminFrom}=setup({role:'designer'});
    await expect(updatePreparedPublication(id,payload()))
      .rejects.toThrow('REDIRECT err: Preparação inválida ou sem permissão.');
    expect(adminFrom).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('does not edit queue items with an external processing claim',async()=>{
    const {write}=setup({row:{...record,claimed_at:'2026-12-02T16:00:00Z'}});
    await expect(updatePreparedPublication(id,payload()))
      .rejects.toThrow('já foi autorizado');
    expect(write.update).not.toHaveBeenCalled();
  });

  it('requires activity to remain approved for Instagram',async()=>{
    const {write,activity}=setup({activityFound:false});
    await expect(updatePreparedPublication(id,payload()))
      .rejects.toThrow('continuar aprovado');
    expect(activity.eq).toHaveBeenCalledWith('status','aprovado');
    expect(activity.eq).toHaveBeenCalledWith('channel','instagram');
    expect(write.update).not.toHaveBeenCalled();
  });

  it('performs compare-and-set against state, timestamps and Meta containers',async()=>{
    const {write}=setup();
    await expect(updatePreparedPublication(id,payload()))
      .rejects.toThrow('REDIRECT ok: Preparação atualizada');
    expect(write.update).toHaveBeenCalledWith(expect.objectContaining({
      publication_mode:'manual',
      scheduled_at:null,
      caption:'Legenda final de teste',
    }));
    expect(write.eq).toHaveBeenCalledWith('id',id);
    expect(write.eq).toHaveBeenCalledWith('state','prepared');
    expect(write.eq).toHaveBeenCalledWith('updated_at',updatedAt);
    expect(write.eq).toHaveBeenCalledWith('child_container_ids','{}');
    for(const col of ['armed_at','claimed_at','container_id','published_media_id'])
      expect(write.is).toHaveBeenCalledWith(col,null);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/marketing');
  });

  it('prevents an outdated tab from overwriting a concurrent edit',async()=>{
    setup({updated:false});
    await expect(updatePreparedPublication(id,payload()))
      .rejects.toThrow('mudou em outra sessão');
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
