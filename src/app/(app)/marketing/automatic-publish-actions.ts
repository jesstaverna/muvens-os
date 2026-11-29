'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { flash,requireModule } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { EDITORIAL_PLAN_IDS } from '@/lib/editorial';
import { FORMAT_LABELS,type PublicationKind } from '@/lib/instagram/publication-formats';
const back='/marketing?brand=muvens&tab=schedule';
export async function armAutomaticPublication(id:string,fd:FormData){
 const {profile,user}=await requireModule('marketing');
 if(profile.role!=='admin'||!z.string().uuid().safeParse(id).success||fd.get('confirmation')!=='yes')flash(back,'err','Confirme a publicação automática.');
 if(process.env.INSTAGRAM_PUBLISH_ENABLED!=='true'||process.env.INSTAGRAM_AUTOMATIC_PUBLISH_ENABLED!=='true')flash(back,'err','Publicação automática ainda desativada.');
 const db=createAdminClient();
 const {data:manual,error:manualError}=await db.from('editorial_publish_queue').select('id').eq('brand','muvens').eq('publication_mode','manual').eq('state','published').not('published_media_id','is',null).limit(1);
 if(manualError||!manual?.length)flash(back,'err','Valide uma publicação manual antes de liberar agendamentos.');
 const {data:row,error}=await db.from('editorial_publish_queue').select('activity_id,scheduled_at,media_kind').eq('id',id).eq('brand','muvens').eq('publication_mode','automatic').eq('state','prepared').is('armed_at',null).maybeSingle();
 if(error||!row||!row.scheduled_at||Date.parse(row.scheduled_at)<=Date.now())flash(back,'err','Selecione um agendamento futuro não autorizado.');
 const {data:activity,error:activityError}=await db.from('marketing_activities').select('id').eq('id',row.activity_id).eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo').eq('status','aprovado').eq('channel','instagram').ilike('format',FORMAT_LABELS[row.media_kind as PublicationKind]??'__invalid__').maybeSingle();
 if(activityError||!activity)flash(back,'err','Conteúdo não aprovado.');
 const {data:updated,error:writeError}=await db.from('editorial_publish_queue').update({armed_at:new Date().toISOString(),armed_by:user.id,updated_at:new Date().toISOString()}).eq('id',id).eq('brand','muvens').eq('publication_mode','automatic').eq('state','prepared').eq('scheduled_at',row.scheduled_at).is('armed_at',null).gt('scheduled_at',new Date().toISOString()).select('id').maybeSingle();
 if(writeError||!updated)flash(back,'err','Não foi possível autorizar o agendamento.');
 revalidatePath('/marketing');flash(back,'ok','Agendamento autorizado.');
}
export async function disarmAutomaticPublication(id:string){
 const {profile}=await requireModule('marketing');
 if(profile.role!=='admin'||!z.string().uuid().safeParse(id).success)flash(back,'err','Registro inválido.');
 const {data,error}=await createAdminClient().from('editorial_publish_queue').update({armed_at:null,armed_by:null,updated_at:new Date().toISOString()}).eq('id',id).eq('brand','muvens').eq('publication_mode','automatic').in('state',['prepared','container_ready']).not('armed_at','is',null).select('id').maybeSingle();
 if(error||!data)flash(back,'err','Não foi possível desautorizar. Verifique o estado atual.');
 revalidatePath('/marketing');flash(back,'ok','Autorização removida. Nenhum novo envio será iniciado.');
}
