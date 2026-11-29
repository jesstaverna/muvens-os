import { createAdminClient } from '@/lib/supabase/admin';
import { EDITORIAL_MEDIA_BUCKET } from '@/lib/editorial-media';
import { SubmitButton } from '@/components/SubmitButton';
import { armAutomaticPublication,disarmAutomaticPublication } from './automatic-publish-actions';

export async function AutomaticPublicationReview({id,activityId,mediaPath,mediaPaths,caption,state,armedAt,scheduledAt,enabled}:{id:string;activityId:string;mediaPath:string;mediaPaths?:string[];caption:string;state:string;armedAt:string|null;scheduledAt:string|null;enabled:boolean}){
 if(!['prepared','container_ready'].includes(state))return null;
 const paths=mediaPaths?.length?mediaPaths:[mediaPath];
 const valid=paths.every(p=>p.startsWith('muvens/'+activityId+'/')&&/^muvens\/[0-9a-f-]+\/[a-zA-Z0-9._-]+\.(jpe?g|mp4)$/i.test(p));
 const storage=createAdminClient().storage.from(EDITORIAL_MEDIA_BUCKET);
 const previews=valid?await Promise.all(paths.map(async p=>({path:p,url:(await storage.createSignedUrl(p,600)).data?.signedUrl}))):[];
 const url=previews.length===paths.length&&previews.every(p=>p.url);
 
 const future=scheduledAt!==null&&Date.parse(scheduledAt)>Date.now();
 return <details className="mt-3 w-full rounded-xl border border-line p-3"><summary className="cursor-pointer text-sm font-medium">Revisar agendamento · {armedAt?'Autorizado':'Não autorizado'}</summary>
 <div className="mt-3 grid gap-4 sm:grid-cols-[180px_1fr]">{url?<div className="grid gap-2">{previews.map((p,i)=><div key={p.path}>{/\.mp4$/i.test(p.path)?<video src={p.url} controls preload="metadata" className="w-full rounded-lg"/>:<img src={p.url} alt={'Arte '+(i+1)} className="w-full rounded-lg object-contain" referrerPolicy="no-referrer"/>}{previews.length>1&&<p className="text-xs text-muted">Card {i+1}</p>}</div>)}</div>:<p className="text-sm text-muted">Arte indisponível.</p>}<div><p className="text-xs font-semibold text-muted">@muvens_ag · {scheduledAt?new Date(scheduledAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Sem horário'}</p><p className="mt-2 whitespace-pre-wrap break-words text-sm">{caption}</p></div></div>
 {armedAt?<form className="mt-3" action={disarmAutomaticPublication.bind(null,id)}><SubmitButton confirm="Remover a autorização para o envio automático?">Desautorizar</SubmitButton></form>:enabled&&future&&url&&state==='prepared'?<form className="mt-3 space-y-3" action={armAutomaticPublication.bind(null,id)}><label className="flex items-center gap-2 text-xs"><input type="checkbox" name="confirmation" value="yes" required/>Confirmo as mídias, legenda, conta e horário de envio automático.</label><SubmitButton confirm="Autorizar esta publicação no horário selecionado?">Autorizar agendamento</SubmitButton></form>:<p className="mt-3 text-xs text-muted">{!future?'Horário vencido ou ausente.':'Envio automático ainda bloqueado até a validação do publicador e do agendador.'}</p>}
 </details>;
}
