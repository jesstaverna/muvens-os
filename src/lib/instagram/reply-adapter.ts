import 'server-only';
import { checkInstagramBrand,type InstagramBrand } from './connection';
import { replyRequest,type ReplyKind,type ReplyEvent } from './reply-policy';
type ReplyResult={ok:true;id:string}|{ok:false;state:'blocked'|'failed'|'uncertain';detail:string};
/** Unwired adapter, intentionally restricted to Instagram Login. No retries or fallback POST. */
export async function sendReviewedReply(brand:InstagramBrand,kind:ReplyKind,event:ReplyEvent,content:string):Promise<ReplyResult>{
 if(process.env.INSTAGRAM_REPLY_ENABLED!=='true'||process.env.INSTAGRAM_REPLY_LOGIN_MODE!=='instagram')return {ok:false,state:'blocked',detail:'Envio de respostas desativado.'};
 const account=await checkInstagramBrand(brand);
 const token=process.env[brand==='muvens'?'INSTAGRAM_MUVENS_ACCESS_TOKEN':'INSTAGRAM_GURIA_ACCESS_TOKEN']?.trim();
 const version=process.env.INSTAGRAM_GRAPH_VERSION||'v27.0';
 if(account.status!=='connected'||!account.profile||!token||!/^v\d+\.\d+$/.test(version))return {ok:false,state:'blocked',detail:'Identidade ou configuração não validada.'};
 const request=replyRequest(kind,event,content,account.profile.id);
 if(!request)return {ok:false,state:'blocked',detail:'Evento fora da janela permitida ou inválido.'};
 try{
  const res=await fetch('https://graph.instagram.com/'+version+'/'+request.path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(request.body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
  const body=await res.json();
  const id=kind==='comment_reply'?body?.id:body?.message_id;
  if(res.ok&&!body?.error&&typeof id==='string'&&/^[a-zA-Z0-9_.:-]{1,256}$/.test(id))return {ok:true,id};
  if(res.ok||res.status===429||res.status>=500)return {ok:false,state:'uncertain',detail:'Resultado inconclusivo. Não repetir automaticamente.'};
  return {ok:false,state:'failed',detail:'Meta: HTTP '+res.status+(Number.isInteger(body?.error?.code)?' / código '+body.error.code:'')};
 }catch{return {ok:false,state:'uncertain',detail:'Resultado desconhecido. Verificar antes de reenviar.'};}
}
