'use server';
import { requireModule,flash } from '@/lib/session';
import { revalidatePath } from 'next/cache';
import { qualificationSchema } from '@/lib/prospecting/qualification';
import {parseScoreEvidence} from '@/lib/prospecting/commercial-score';
import {patchQualification} from '@/lib/prospecting/qualification-store';
export async function saveQualification(id:string,fd:FormData){
 const {supabase,profile}=await requireModule('prospeccao');
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))flash('/prospeccao','err','Prospecto inválido.');
 const back='/prospeccao/'+id;
 const {data:p,error:lookup}=await supabase.from('prospects').select('id,source,status').eq('id',id).maybeSingle();
 if(lookup||!p||p.source==='inbound'||['descartado','convertido'].includes(p.status))flash(back,'err','Prospecto indisponível para qualificação direta.');
 const r=qualificationSchema.safeParse(Object.fromEntries(fd));if(!r.success)flash(back,'err',r.error.issues[0]?.message??'Campos inválidos.');
 const evidence=parseScoreEvidence(fd);if(!evidence.success)flash(back,'err',evidence.error.issues[0]?.message??'Evidências inválidas.');
 const saved=await patchQualification(supabase,id,profile.id,r.data,previous=>({...previous,...evidence.data}));
 if(!saved)flash(back,'err','Não foi possível salvar a qualificação. Reabra a página e tente novamente.');
 revalidatePath('/prospeccao');revalidatePath(back);flash(back,'ok','Qualificação salva. Nenhuma mensagem enviada.');
}
