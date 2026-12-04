'use server';
import {requireModule,flash} from '@/lib/session';
import {revalidatePath} from 'next/cache';
import {qualificationSchema} from '@/lib/prospecting/qualification';
import {parseScoreEvidence} from '@/lib/prospecting/commercial-score';
import {patchQualification} from '@/lib/prospecting/qualification-store';

export type QualificationSaveResult={ok:boolean;message:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function persistQualification(id:string,fd:FormData):Promise<QualificationSaveResult>{
 const {supabase,profile}=await requireModule('prospeccao');
 if(!uuid.test(id))return {ok:false,message:'Prospecto inválido.'};
 const {data:p,error:lookup}=await supabase.from('prospects').select('id,source,status').eq('id',id).maybeSingle();
 if(lookup||!p||p.source==='inbound'||['descartado','convertido'].includes(p.status))
  return {ok:false,message:'Prospecto indisponível para qualificação direta.'};
 const r=qualificationSchema.safeParse(Object.fromEntries(fd));
 if(!r.success)return {ok:false,message:r.error.issues[0]?.message??'Campos inválidos.'};
 const evidence=parseScoreEvidence(fd);
 if(!evidence.success)return {ok:false,message:evidence.error.issues[0]?.message??'Evidências inválidas.'};
 const saved=await patchQualification(supabase,id,profile.id,r.data,previous=>({...previous,...evidence.data}));
 if(!saved)return {ok:false,message:'Não foi possível salvar a qualificação. Reabra a ficha e tente novamente.'};
 revalidatePath('/prospeccao');revalidatePath('/prospeccao/'+id);
 return {ok:true,message:'Qualificação salva. Nenhuma mensagem enviada.'};
}
export async function saveQualification(id:string,fd:FormData){
 const result=await persistQualification(id,fd);
 flash(uuid.test(id)?'/prospeccao/'+id:'/prospeccao',result.ok?'ok':'err',result.message);
}
export async function saveQualificationInline(id:string,fd:FormData):Promise<QualificationSaveResult>{
 return persistQualification(id,fd);
}
