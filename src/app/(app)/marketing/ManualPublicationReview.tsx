import { createAdminClient } from '@/lib/supabase/admin';
import { EDITORIAL_MEDIA_BUCKET } from '@/lib/editorial-media';
import { SubmitButton } from '@/components/SubmitButton';
import { confirmManualStage } from './manual-publish-actions';

export async function ManualPublicationReview({id,activityId,mediaPath,caption,state}:{id:string;activityId:string;mediaPath:string;caption:string;state:string}) {
  if(!['prepared','container_ready'].includes(state))return null;
  const stage=state==='prepared'?'prepared':'container_ready';
  const enabled=process.env.INSTAGRAM_PUBLISH_ENABLED==='true'&&process.env.INSTAGRAM_MANUAL_PUBLISH_ENABLED==='true';
  const valid=mediaPath.startsWith('muvens/'+activityId+'/')&&/^muvens\/[0-9a-f-]+\/[a-zA-Z0-9._-]+\.jpe?g$/i.test(mediaPath);
  const result=valid?await createAdminClient().storage.from(EDITORIAL_MEDIA_BUCKET).createSignedUrl(mediaPath,600):null;
  const url=result?.data?.signedUrl;
  return <details className="mt-3 w-full rounded-xl border border-line p-3"><summary className="cursor-pointer text-sm font-medium">Revisar publicação manual</summary>
    <div className="mt-3 grid gap-4 sm:grid-cols-[180px_1fr]">{url?<img className="w-full max-w-[240px] rounded-lg object-contain" src={url} alt="Arte selecionada para publicação" referrerPolicy="no-referrer"/>:<p className="text-sm text-muted">Arte indisponível.</p>}<div><p className="text-xs font-semibold text-muted">Legenda final · @muvens_ag</p><p className="mt-2 whitespace-pre-wrap break-words text-sm">{caption}</p></div></div>
    {enabled&&url?<form action={confirmManualStage.bind(null,id,stage)} className="mt-4 space-y-3"><label className="flex items-center gap-2 text-xs"><input type="checkbox" name="confirmation" value="yes" required/>Confirmo esta arte, legenda e conta de destino.</label><SubmitButton confirm={stage==='prepared'?'Preparar esta mídia na Meta, sem publicar?':'Publicar este conteúdo agora no Instagram da Muvens?'}>{stage==='prepared'?'Preparar mídia na Meta':'Publicar agora'}</SubmitButton></form>:<p className="mt-3 text-xs text-muted">Envio manual bloqueado até a validação das permissões e a autorização do teste. Nenhuma publicação é feita ao abrir esta prévia.</p>}
  </details>;
}
