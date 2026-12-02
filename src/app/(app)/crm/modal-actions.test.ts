import {beforeEach,describe,expect,it,vi} from 'vitest';

const mocks=vi.hoisted(()=>({
  requireModule:vi.fn(),
  revalidatePath:vi.fn(),
  flash:vi.fn(()=>{throw Error('Unexpected full-page redirect');})
}));
vi.mock('@/lib/session',()=>({requireModule:mocks.requireModule,flash:mocks.flash}));
vi.mock('next/cache',()=>({revalidatePath:mocks.revalidatePath}));

import {
  updateLeadInline,addInteractionInline,addReminderInline,completeReminderInline
} from './actions';

const leadId='42d62993-2db3-4e66-9271-854b658f4b41';
const reminderId='9abc017f-034a-440b-b957-acb1aa1b4d07';
const personId='f4d04d60-b68e-4468-982d-ae03846dc315';

type FakeQuery=ReturnType<typeof chain>;
function chain(result:{data?:unknown;error?:unknown}={data:null,error:null}){
  const q={
    select:vi.fn(),eq:vi.fn(),is:vi.fn(),update:vi.fn(),
    insert:vi.fn(),maybeSingle:vi.fn(),then:vi.fn()
  };
  q.select.mockReturnValue(q);q.eq.mockReturnValue(q);q.is.mockReturnValue(q);
  q.update.mockReturnValue(q);
  q.insert.mockResolvedValue({error:null});
  q.maybeSingle.mockResolvedValue(result);
  q.then.mockImplementation((resolve:(value:unknown)=>void)=>Promise.resolve(resolve(result)));
  return q;
}

function setup(){
  const leadRead=chain({data:{stage_id:'1e41d36b-535f-4a53-8cf7-113b7b4ec79c'},error:null});
  const leadWrite=chain({error:null});
  const interaction=chain();
  const reminder=chain();
  reminder.maybeSingle.mockResolvedValue({data:{id:reminderId},error:null});
  let leadsSeen=0;
  const from=vi.fn((table:string)=>{
    if(table==='leads')return ++leadsSeen===1?leadRead:leadWrite;
    if(table==='lead_interactions')return interaction;
    if(table==='lead_reminders')return reminder;
    throw Error('Unexpected table: '+table);
  });
  mocks.requireModule.mockResolvedValue({
    supabase:{from},profile:{id:personId,active:true,role:'admin',client_id:null}
  });
  return {leadRead,leadWrite,interaction,reminder,from};
}

beforeEach(()=>vi.clearAllMocks());

describe('modal CRM actions do not navigate away from Kanban',()=>{
  it('edits lead data, keeps the stage and returns a message rather than redirecting',async()=>{
    const {leadRead,leadWrite}=setup();
    const form=new FormData();form.set('name','Empresa Teste');
    const result=await updateLeadInline(leadId,form);
    expect(result).toEqual({ok:true,message:'Lead atualizado.'});
    expect(leadRead.select).toHaveBeenCalledWith('stage_id');
    expect(leadWrite.update).toHaveBeenCalledWith(expect.objectContaining({name:'Empresa Teste'}));
    expect(mocks.flash).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/crm/'+leadId);
  });

  it('returns validation feedback inline without writing to the database',async()=>{
    const {leadWrite}=setup();
    const form=new FormData();form.set('name','A');
    const result=await updateLeadInline(leadId,form);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('nome');
    expect(leadWrite.update).not.toHaveBeenCalled();
    expect(mocks.flash).not.toHaveBeenCalled();
  });

  it('logs a valid interaction while staying inside the modal',async()=>{
    const {interaction}=setup();
    const form=new FormData();form.set('kind','whatsapp');
    form.set('content','  Conversa de teste  ');
    const result=await addInteractionInline(leadId,form);
    expect(result.ok).toBe(true);
    expect(interaction.insert).toHaveBeenCalledWith({
      lead_id:leadId,kind:'whatsapp',content:'Conversa de teste',created_by:personId
    });
    expect(mocks.flash).not.toHaveBeenCalled();
  });

  it('rejects invalid interaction types before writing',async()=>{
    const {interaction}=setup();
    const form=new FormData();form.set('kind','sistema');form.set('content','Test');
    const result=await addInteractionInline(leadId,form);
    expect(result.ok).toBe(false);
    expect(interaction.insert).not.toHaveBeenCalled();
  });

  it('creates a reminder only with a valid date and returns feedback inline',async()=>{
    const {reminder}=setup();
    const invalid=new FormData();invalid.set('title','Acompanhar');
    invalid.set('due_at','invalid');
    expect((await addReminderInline(leadId,invalid)).ok).toBe(false);
    expect(reminder.insert).not.toHaveBeenCalled();
    const valid=new FormData();valid.set('title','Acompanhar');
    valid.set('due_at','2026-12-08T13:30');
    expect((await addReminderInline(leadId,valid)).ok).toBe(true);
    expect(reminder.insert).toHaveBeenCalledWith(expect.objectContaining({
      lead_id:leadId,title:'Acompanhar',assigned_to:personId
    }));
  });

  it('marks an open reminder complete by lead id and never redirects',async()=>{
    const {reminder}=setup();
    const result=await completeReminderInline(leadId,reminderId);
    expect(result).toEqual({ok:true,message:'Lembrete concluído.'});
    expect(reminder.eq).toHaveBeenCalledWith('lead_id',leadId);
    expect(reminder.is).toHaveBeenCalledWith('done_at',null);
    expect(mocks.flash).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/crm');
  });
});
