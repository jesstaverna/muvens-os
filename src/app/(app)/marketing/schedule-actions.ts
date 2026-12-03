'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { flash,requireModule } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { EDITORIAL_PLAN_IDS,validDay,validTime } from '@/lib/editorial';
import { EDITORIAL_MEDIA_BUCKET } from '@/lib/editorial-media';

import { publicationKind,validPublicationNames } from '@/lib/instagram/publication-formats';

const back='/marketing?brand=muvens&tab=schedule';
const schema=z.object({mode:z.enum(['manual','automatic']),date:z.string().optional(),time:z.string().optional(),caption:z.string().trim().min(1).max(2200)});
export async function preparePublication(id:string,fd:FormData) {
  const {supabase,profile,user}=await requireModule('marketing');
  if(profile.role!=='admin'||!z.string().uuid().safeParse(id).success) flash(back,'err','Conteúdo inválido ou sem acesso.');
  const parsed=schema.safeParse(Object.fromEntries(fd));
  if(!parsed.success) flash(back,'err','Informe modalidade e legenda.');
  const v=parsed.data;
  let scheduledAt: string|null=null;
  if(v.mode==='automatic') {
    if(!v.date||!v.time||!validDay(v.date)||!validTime(v.time)) flash(back,'err','Informe data e horário válidos.');
    const scheduled=new Date(v.date+'T'+v.time+':00-03:00');
    if(!Number.isFinite(scheduled.getTime())||scheduled.getTime()<=Date.now()) flash(back,'err','Escolha uma data e horário futuros.');
    scheduledAt=scheduled.toISOString();
  }
  const {data:activity,error}=await supabase.from('marketing_activities').select('id,format,status,channel').eq('id',id).eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo').maybeSingle();
  if(error||!activity||activity.status!=='aprovado'||activity.channel!=='instagram'||!publicationKind(activity.format)) flash(back,'err','Somente conteúdos aprovados do Instagram podem ser preparados.');
  const kind=publicationKind(activity.format)!;
  const names=fd.getAll('media').map(String).filter(Boolean);
  if(!validPublicationNames(kind,names))flash(back,'err','Selecione os arquivos exigidos pelo formato, sem repetir itens.');
  const admin=createAdminClient();
  const folder='muvens/'+id;
  const files=await admin.storage.from(EDITORIAL_MEDIA_BUCKET).list(folder,{limit:100});
  if(files.error||!names.every(name=>files.data?.some(f=>f.id&&f.name===name&&f.metadata?.mimetype===(kind==='reel'?'video/mp4':'image/jpeg')))) flash(back,'err','Mídia não encontrada no conteúdo.');
  const {error:writeError}=await admin.from('editorial_publish_queue').insert({activity_id:id,brand:'muvens',platform:'instagram',publication_mode:v.mode,scheduled_at:scheduledAt,caption:v.caption,media_kind:kind,media_paths:names.map(n=>folder+'/'+n),media_path:folder+'/'+names[0],created_by:user.id});
  if(writeError) flash(back,'err',writeError.code==='23505'?'Já existe um registro para este conteúdo. Nenhuma duplicata foi criada.':'Fila de preparação indisponível.');
  revalidatePath('/marketing');
  flash(back,'ok','Registro preparado. O envio à Meta ainda não está habilitado.');
}
export async function cancelPrepared(id:string) {
  const {profile}=await requireModule('marketing');
  if(profile.role!=='admin'||!z.string().uuid().safeParse(id).success) flash(back,'err','Registro inválido.');
  const {data,error}=await createAdminClient().from('editorial_publish_queue').update({state:'cancelled',updated_at:new Date().toISOString()}).eq('id',id).eq('brand','muvens').eq('platform','instagram').eq('state','prepared')
    .is('armed_at',null).is('claimed_at',null)
    .is('container_id',null).is('published_media_id',null)
    .eq('child_container_ids','{}')
    .select('id').maybeSingle();
  if(error||!data) flash(back,'err','Este registro já foi autorizado ou processado, ou a fila foi alterada. Atualize antes de cancelar.');
  revalidatePath('/marketing');flash(back,'ok','Preparação cancelada.');
}
