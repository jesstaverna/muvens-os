'use server';

import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {flash,requireModule} from '@/lib/session';
import {createAdminClient} from '@/lib/supabase/admin';
import {EDITORIAL_PLAN_IDS} from '@/lib/editorial';
import {canEditPreparedPublication,parsePreparedSettings} from '@/lib/publication-queue-edit';

const back='/marketing?brand=muvens&tab=schedule';

/** Compare-and-set operation: editing is only allowed while no publication attempt exists. */
export async function updatePreparedPublication(id:string,formData:FormData){
  const {supabase,profile}=await requireModule('marketing');
  if(profile.role!=='admin'||!z.string().uuid().safeParse(id).success)
    flash(back,'err','Preparação inválida ou sem permissão.');

  const parsed=parsePreparedSettings({
    mode:String(formData.get('mode')??''),
    date:String(formData.get('date')??''),
    time:String(formData.get('time')??''),
    caption:String(formData.get('caption')??'')
  });
  if(!parsed.ok)flash(back,'err',parsed.message);

  const admin=createAdminClient();
  const {data:row,error:readError}=await admin.from('editorial_publish_queue')
    .select('id,activity_id,brand,platform,state,armed_at,claimed_at,container_id,child_container_ids,published_media_id,updated_at')
    .eq('id',id).eq('brand','muvens').eq('platform','instagram').maybeSingle();
  if(readError||!row)flash(back,'err','Registro da fila não encontrado.');
  if(!canEditPreparedPublication(row))
    flash(back,'err','Este registro já foi autorizado, processado ou encerrado e não pode ser editado.');

  const {data:activity,error:activityError}=await supabase.from('marketing_activities')
    .select('id').eq('id',row.activity_id).eq('plan_id',EDITORIAL_PLAN_IDS.muvens)
    .eq('kind','conteudo').eq('status','aprovado').eq('channel','instagram')
    .maybeSingle();
  if(activityError||!activity)flash(back,'err','O conteúdo precisa continuar aprovado para receber alterações de preparação.');

  const {data:updated,error:writeError}=await admin.from('editorial_publish_queue')
    .update({...parsed.settings,updated_at:new Date().toISOString()})
    .eq('id',id).eq('brand','muvens').eq('platform','instagram')
    .eq('state','prepared').eq('updated_at',row.updated_at)
    .is('armed_at',null).is('claimed_at',null)
    .is('container_id',null).is('published_media_id',null)
    // Carrosséis podem receber contêineres individuais antes da transição de estado.
    // A condição no UPDATE impede edição em corrida com esse processamento.
    .eq('child_container_ids','{}')
    .select('id').maybeSingle();
  if(writeError)flash(back,'err','Não foi possível salvar a edição. Confira a modalidade e a data.');
  if(!updated)flash(back,'err','A preparação mudou em outra sessão. Recarregue a fila antes de editar.');
  revalidatePath('/marketing');
  flash(back,'ok','Preparação atualizada. Nenhum envio à Meta foi realizado.');
}
