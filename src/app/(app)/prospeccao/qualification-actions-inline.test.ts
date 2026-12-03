import {beforeEach,describe,expect,it,vi} from 'vitest';

const mocks=vi.hoisted(()=>({
  requireModule:vi.fn(),
  flash:vi.fn(()=>{throw new Error('legacy redirect');}),
  revalidatePath:vi.fn(),
  schema:vi.fn(),
  evidence:vi.fn()
}));
vi.mock('@/lib/session',()=>({
  requireModule:mocks.requireModule,flash:mocks.flash
}));
vi.mock('next/cache',()=>({revalidatePath:mocks.revalidatePath}));
vi.mock('@/lib/prospecting/qualification',()=>({
  qualificationSchema:{safeParse:mocks.schema}
}));
vi.mock('@/lib/prospecting/commercial-score',()=>({
  parseScoreEvidence:mocks.evidence
}));

import {saveQualificationInline,saveQualification} from './qualification-actions';

const id='287d4b83-45d2-4e73-a56e-1b7f4f27830c';
const profile='ef4f1b52-d3bf-4db8-acdd-161ae9f61b02';

function setup(){
 const lookup={data:{id,source:'google_maps',status:'aprovado'},error:null};
 const prospectQuery={select:vi.fn(),eq:vi.fn(),maybeSingle:vi.fn()};
 prospectQuery.select.mockReturnValue(prospectQuery);
 prospectQuery.eq.mockReturnValue(prospectQuery);
 prospectQuery.maybeSingle.mockResolvedValue(lookup);
 const qualificationQuery={upsert:vi.fn().mockResolvedValue({error:null})};
 const from=vi.fn((table:string)=>{
  if(table==='prospects')return prospectQuery;
  if(table==='prospect_qualifications')return qualificationQuery;
  throw new Error('Unexpected table '+table);
 });
 mocks.requireModule.mockResolvedValue({supabase:{from},profile:{id:profile}});
 mocks.schema.mockReturnValue({success:true,data:{fit:'good'}});
 mocks.evidence.mockReturnValue({success:true,data:{site_quality:7}});
 return {lookup,prospectQuery,qualificationQuery,from};
}
beforeEach(()=>vi.clearAllMocks());

describe('qualificação inline na janela de prospectos',()=>{
 it('salva qualificação via RLS e retorna feedback sem tirar o usuário do Radar',async()=>{
  const {qualificationQuery}=setup();
  const result=await saveQualificationInline(id,new FormData());
  expect(result).toEqual({ok:true,message:'Qualificação salva. Nenhuma mensagem enviada.'});
  expect(qualificationQuery.upsert).toHaveBeenCalledWith(
   expect.objectContaining({prospect_id:id,fit:'good',updated_by:profile}),
   {onConflict:'prospect_id'}
  );
  expect(mocks.revalidatePath).toHaveBeenCalledWith('/prospeccao');
  expect(mocks.revalidatePath).toHaveBeenCalledWith('/prospeccao/'+id);
  expect(mocks.flash).not.toHaveBeenCalled();
 });

 it('impede salvar qualificação de prospectos já encerrados',async()=>{
  const {prospectQuery,qualificationQuery}=setup();
  prospectQuery.maybeSingle.mockResolvedValue({data:{id,source:'google_maps',status:'descartado'},error:null});
  const result=await saveQualificationInline(id,new FormData());
  expect(result.ok).toBe(false);
  expect(qualificationQuery.upsert).not.toHaveBeenCalled();
 });

 it('retorna erro inline quando o formulário é inválido',async()=>{
  const {qualificationQuery}=setup();
  mocks.schema.mockReturnValue({success:false,error:{issues:[{message:'Aderência inválida'}]}});
  const result=await saveQualificationInline(id,new FormData());
  expect(result).toEqual({ok:false,message:'Aderência inválida'});
  expect(qualificationQuery.upsert).not.toHaveBeenCalled();
 });

 it('preserva o redirect tradicional para a página completa',async()=>{
  setup();
  await expect(saveQualification(id,new FormData())).rejects.toThrow('legacy redirect');
  expect(mocks.flash).toHaveBeenCalledWith('/prospeccao/'+id,'ok','Qualificação salva. Nenhuma mensagem enviada.');
 });
});
