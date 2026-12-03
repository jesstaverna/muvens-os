'use server';
import {requireModule,flash} from '@/lib/session';
import {revalidatePath} from 'next/cache';
import {qualificationSchema} from '@/lib/prospecting/qualification';
import {parseScoreEvidence} from '@/lib/prospecting/commercial-score';

export type QualificationSaveResult={ok:boolean;message:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Preserva o mesmo RLS, validações e upsert da ficha tradicional. */
async function persistQualification(id:string,fd:FormData):Promise<QualificationSaveResult>{
 const {supabase,profile}=await requireModule('prospeccao');
 if(!uuid.test(id))return {ok:false,message:'Prospecto inválido.'};
 const {data:p,error:lookup}=await supabase.from('prospects')
  .select('id,source,status').eq('id',id).maybeSingle();
 if(lookup||!p||p.source==='inbound'||['descartado','convertido'].includes(p.status))
  return {ok:false,message:'Prospecto indisponível para qualificação direta.'};
 const parsed=qualificationSchema.safeParse(Object.fromEntries(fd));
 if(!parsed.success)return {ok:false,message:parsed.error.issues[0]?.message??'Campos inválidos.'};
 const evidence=parseScoreEvidence(fd);
 if(!evidence.success)return {ok:false,message:evidence.error.issues[0]?.message??'Evidências inválidas.'};
 const {error}=await supabase.from('prospect_qualifications')
  .upsert({prospect_id:id,...parsed.data,score_evidence:evidence.data,
   updated_by:profile.id,updated_at:new Date().toISOString()},{onConflict:'prospect_id'});
 if(error)return {ok:false,message:'Não foi possível salvar a qualificação.'};
 revalidatePath('/prospeccao');
 revalidatePath('/prospeccao/'+id);
 return {ok:true,message:'Qualificação salva. Nenhuma mensagem enviada.'};
}

export async function saveQualification(id:string,fd:FormData){
 const result=await persistQualification(id,fd);
 const back=uuid.test(id)?'/prospeccao/'+id:'/prospeccao';
 flash(back,result.ok?'ok':'err',result.message);
}

/** Versão sem redirect para o modal contextual. */
export async function saveQualificationInline(id:string,fd:FormData):Promise<QualificationSaveResult>{
 return persistQualification(id,fd);
}
