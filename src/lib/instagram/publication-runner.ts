import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { EDITORIAL_PLAN_IDS } from '@/lib/editorial';
import { EDITORIAL_MEDIA_BUCKET } from '@/lib/editorial-media';
import { createImageContainer,publishImageContainer,readContainerStatus } from './publisher';

type Mode='manual'|'automatic';
type QueueRow={id:string;activity_id:string;brand:string;platform:string;publication_mode:Mode;scheduled_at:string|null;state:string;caption:string;media_path:string;container_id:string|null;armed_at?:string|null;armed_by?:string|null};
type Outcome={state:string;detail:string};
/** Server-only execution primitive. No route or worker calls this function yet.
 * Only invoke after explicit authorization for manual mode or an armed automatic job.
 * A stalled creating/publishing record must be reconciled, never blindly reclaimed. */
export async function advancePublication(db:SupabaseClient,id:string,mode:Mode,expectedStage?:'prepared'|'container_ready'):Promise<Outcome> {
  if(process.env.INSTAGRAM_PUBLISH_ENABLED!=='true')return {state:'disabled',detail:'Envio desativado.'};
  if(mode==='automatic'&&process.env.INSTAGRAM_AUTOMATIC_PUBLISH_ENABLED!=='true')return {state:'disabled',detail:'Publicação automática desativada.'};
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return {state:'invalid',detail:'Registro inválido.'};
  const {data,error}=await db.from('editorial_publish_queue').select('*').eq('id',id).eq('brand','muvens').eq('platform','instagram').eq('publication_mode',mode).maybeSingle();
  if(error||!data)return {state:'unavailable',detail:'Registro indisponível.'};
  const row=data as QueueRow;
  if(expectedStage && row.state!==expectedStage)return {state:'stale',detail:'O registro mudou. Atualize a página e confirme novamente.'};
  if(!['prepared','container_ready'].includes(row.state))return {state:row.state,detail:'Nenhum novo envio realizado.'};
  if(mode==='automatic'){
    if(!row.armed_at||!row.armed_by)return {state:'blocked',detail:'Agendamento sem autorização explícita.'};
    const scheduled=Date.parse(row.scheduled_at??'');
    if(!Number.isFinite(scheduled)||scheduled>Date.now())return {state:'waiting',detail:'Aguardando horário.'};
    if(Date.now()-scheduled>15*60*1000)return {state:'expired',detail:'Horário excedido. Requer revisão, sem envio tardio.'};
  }
  const activity=await db.from('marketing_activities').select('id').eq('id',row.activity_id).eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo').eq('status','aprovado').eq('channel','instagram').ilike('format','estático').maybeSingle();
  if(activity.error||!activity.data)return {state:'blocked',detail:'Conteúdo não aprovado ou fora do plano autorizado.'};
  if(!row.media_path.startsWith('muvens/'+row.activity_id+'/')||!/^muvens\/[0-9a-f-]+\/[a-zA-Z0-9._-]+\.jpe?g$/i.test(row.media_path))return {state:'invalid',detail:'Arquivo inválido.'};
  async function persist(expected:string,state:string,extra:Record<string,unknown>={}):Promise<Outcome>{
    const result=await db.from('editorial_publish_queue').update({state,updated_at:new Date().toISOString(),...extra}).eq('id',id).eq('state',expected).select('id').maybeSingle();
    return result.error||!result.data?{state:'reconcile',detail:'Não foi possível persistir o resultado. Não repetir o envio.'}:{state,detail:state==='published'?'Publicação confirmada pela Meta.':'Etapa registrada.'};
  }
  if(row.state==='prepared'){
    const signed=await db.storage.from(EDITORIAL_MEDIA_BUCKET).createSignedUrl(row.media_path,3600);
    if(signed.error||!signed.data?.signedUrl)return {state:'blocked',detail:'Arquivo não disponível.'};
    const claim=await db.rpc('claim_editorial_publication',{p_id:id,p_stage:'prepared',p_mode:mode});
    if(claim.error||!Array.isArray(claim.data)||claim.data.length!==1)return {state:'busy',detail:'Registro não adquirido.'};
    const claimed=claim.data[0] as QueueRow;
    if(claimed.media_path!==row.media_path||claimed.caption!==row.caption)return persist('creating','failed',{last_error:'Registro mudou antes do envio.'});
    const result=await createImageContainer('muvens',signed.data.signedUrl,claimed.caption);
    return result.ok?persist('creating','container_ready',{container_id:result.value,last_error:null}):persist('creating',result.reason==='uncertain'?'uncertain':'failed',{last_error:result.detail});
  }
  if(!row.container_id)return {state:'reconcile',detail:'Contêiner ausente.'};
  const status=await readContainerStatus('muvens',row.container_id);
  if(!status.ok||status.value==='IN_PROGRESS')return {state:'container_ready',detail:'Aguardando confirmação do processamento.'};
  if(status.value==='PUBLISHED')return persist('container_ready','uncertain',{last_error:'Contêiner já publicado; reconciliar ID externo.'});
  if(status.value!=='FINISHED')return persist('container_ready','failed',{last_error:'Contêiner inválido ou expirado.'});
  const claim=await db.rpc('claim_editorial_publication',{p_id:id,p_stage:'container_ready',p_mode:mode});
  if(claim.error||!Array.isArray(claim.data)||claim.data.length!==1)return {state:'busy',detail:'Registro não adquirido.'};
  const claimed=claim.data[0] as QueueRow;
  if(claimed.container_id!==row.container_id)return persist('publishing','failed',{last_error:'Contêiner mudou antes do envio.'});
  const result=await publishImageContainer('muvens',row.container_id);
  return result.ok?persist('publishing','published',{published_media_id:result.value,published_at:new Date().toISOString(),last_error:null}):persist('publishing',result.reason==='uncertain'?'uncertain':'failed',{last_error:result.detail});
}
