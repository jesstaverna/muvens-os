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

import {cancelPrepared} from './schedule-actions';

const rowId='0b469c22-c8e3-4232-b8f0-ccf4570ee301';

function setup({role='admin',updated=true}:{role?:string;updated?:boolean}={}){
  const update=vi.fn(),eq=vi.fn(),is=vi.fn(),select=vi.fn(),maybeSingle=vi.fn();
  const query={update,eq,is,select,maybeSingle};
  update.mockReturnValue(query);eq.mockReturnValue(query);is.mockReturnValue(query);
  select.mockReturnValue(query);
  maybeSingle.mockResolvedValue({data:updated?{id:rowId}:null,error:null});
  const from=vi.fn().mockReturnValue(query);
  mocks.createAdminClient.mockReturnValue({from});
  mocks.requireModule.mockResolvedValue({profile:{role,active:true}});
  return {query,from};
}
beforeEach(()=>{
  vi.clearAllMocks();
  mocks.flash.mockImplementation((_path:string,kind:string,message:string)=>{
    throw Error('REDIRECT '+kind+': '+message);
  });
});

describe('cancelPrepared does not revoke publishing attempts',()=>{
  it('does not use privileged queue access for a non-admin',async()=>{
    const {from}=setup({role:'designer'});
    await expect(cancelPrepared(rowId)).rejects.toThrow('REDIRECT err: Registro inválido.');
    expect(from).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
  it('cancels only untouched MUVENS Instagram preparation records',async()=>{
    const {query,from}=setup();
    await expect(cancelPrepared(rowId)).rejects.toThrow('REDIRECT ok: Preparação cancelada.');
    expect(from).toHaveBeenCalledWith('editorial_publish_queue');
    expect(query.update).toHaveBeenCalledWith(expect.objectContaining({state:'cancelled'}));
    expect(query.eq).toHaveBeenCalledWith('id',rowId);
    expect(query.eq).toHaveBeenCalledWith('brand','muvens');
    expect(query.eq).toHaveBeenCalledWith('platform','instagram');
    expect(query.eq).toHaveBeenCalledWith('state','prepared');
    expect(query.eq).toHaveBeenCalledWith('child_container_ids','{}');
    for(const column of ['armed_at','claimed_at','container_id','published_media_id'])
      expect(query.is).toHaveBeenCalledWith(column,null);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/marketing');
  });
  it('handles stale or already processed records without assuming cancellation',async()=>{
    setup({updated:false});
    await expect(cancelPrepared(rowId)).rejects.toThrow('REDIRECT err: Este registro já foi autorizado ou processado');
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
  it('rejects malformed record IDs before writing',async()=>{
    const {from}=setup();
    await expect(cancelPrepared('bad-id')).rejects.toThrow('REDIRECT err: Registro inválido.');
    expect(from).not.toHaveBeenCalled();
  });
});
