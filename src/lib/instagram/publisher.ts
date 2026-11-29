import 'server-only';
import { checkInstagramBrand, type InstagramBrand } from './connection';

type Context = { host: 'graph.facebook.com'|'graph.instagram.com'; version:string; accountId:string; token:string };
type Result<T> = { ok:true; value:T } | { ok:false; reason:'disabled'|'identity'|'invalid'|'rejected'|'uncertain'; detail:string };

async function context(brand:InstagramBrand):Promise<Context|null> {
  const status=await checkInstagramBrand(brand);
  const token=process.env[brand==='muvens'?'INSTAGRAM_MUVENS_ACCESS_TOKEN':'INSTAGRAM_GURIA_ACCESS_TOKEN']?.trim();
  const version=process.env.INSTAGRAM_GRAPH_VERSION||'v27.0';
  if(status.status!=='connected'||!status.profile||!token||!/^v\d+\.\d+$/.test(version)||(status.host!=='graph.facebook.com'&&status.host!=='graph.instagram.com'))return null;
  return {host:status.host,version,accountId:status.profile.id,token};
}
function validId(id:unknown):id is string {return typeof id==='string'&&/^\d{1,32}$/.test(id);}
function validSignedMedia(value:string):boolean {
  try {
    const u=new URL(value), base=new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!);
    return u.protocol==='https:'&&u.origin===base.origin&&!u.username&&!u.password&&u.pathname.startsWith('/storage/v1/object/sign/editorial-media/')&&!!u.searchParams.get('token')&&!u.hash;
  }catch{return false;}
}
async function post(ctx:Context,edge:'media'|'media_publish',body:URLSearchParams):Promise<Result<string>> {
  try {
    const res=await fetch('https://'+ctx.host+'/'+ctx.version+'/'+ctx.accountId+'/'+edge,{method:'POST',headers:{Authorization:'Bearer '+ctx.token,'Content-Type':'application/x-www-form-urlencoded'},body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
    const result=await res.json();
    if(res.ok&&!result?.error&&validId(result?.id))return {ok:true,value:result.id};
    if(res.status>=500||res.status===429||res.ok)return {ok:false,reason:'uncertain',detail:'Resposta inconclusiva da Meta. Não repetir automaticamente.'};
    return {ok:false,reason:'rejected',detail:'Meta: HTTP '+res.status+(Number.isInteger(result?.error?.code)?' / código '+result.error.code:'')};
  }catch{return {ok:false,reason:'uncertain',detail:'Resultado desconhecido. Verifique a Meta antes de tentar novamente.'};}
}
/** Unwired adapter. No callers or worker enabled in this release. */
export async function createImageContainer(brand:InstagramBrand,imageUrl:string,caption:string):Promise<Result<string>> {
  if(process.env.INSTAGRAM_PUBLISH_ENABLED!=='true')return {ok:false,reason:'disabled',detail:'Envio desativado.'};
  if(!validSignedMedia(imageUrl)||typeof caption!=='string'||caption.length>2200)return {ok:false,reason:'invalid',detail:'Mídia ou legenda inválida.'};
  const ctx=await context(brand);
  if(!ctx)return {ok:false,reason:'identity',detail:'Conta não validada.'};
  return post(ctx,'media',new URLSearchParams({image_url:imageUrl,caption}));
}
/** Must be called only with a persisted container ID after an exclusive database claim. No retries. */
export async function publishImageContainer(brand:InstagramBrand,containerId:string):Promise<Result<string>> {
  if(process.env.INSTAGRAM_PUBLISH_ENABLED!=='true')return {ok:false,reason:'disabled',detail:'Envio desativado.'};
  if(!validId(containerId))return {ok:false,reason:'invalid',detail:'Contêiner inválido.'};
  const ctx=await context(brand);
  if(!ctx)return {ok:false,reason:'identity',detail:'Conta não validada.'};
  return post(ctx,'media_publish',new URLSearchParams({creation_id:containerId}));
}

/** Read container processing state before the irreversible publish request. */
export async function readContainerStatus(brand:InstagramBrand,containerId:string):Promise<Result<'FINISHED'|'IN_PROGRESS'|'ERROR'|'EXPIRED'|'PUBLISHED'>> {
  if(!validId(containerId))return {ok:false,reason:'invalid',detail:'Contêiner inválido.'};
  const ctx=await context(brand);
  if(!ctx)return {ok:false,reason:'identity',detail:'Conta não validada.'};
  try {
    const url=new URL('https://'+ctx.host+'/'+ctx.version+'/'+containerId);
    url.searchParams.set('fields','status_code');
    const res=await fetch(url,{headers:{Authorization:'Bearer '+ctx.token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
    const body=await res.json();
    const code=body?.status_code;
    if(res.ok&&['FINISHED','IN_PROGRESS','ERROR','EXPIRED','PUBLISHED'].includes(code))return {ok:true,value:code};
    return {ok:false,reason:'uncertain',detail:'Não foi possível confirmar o processamento da mídia.'};
  } catch {return {ok:false,reason:'uncertain',detail:'Consulta de processamento indisponível.'};}
}

/** Create a single Reel or an image child, not a published post. */
export async function createReelContainer(brand:InstagramBrand,videoUrl:string,caption:string):Promise<Result<string>> {
  if(process.env.INSTAGRAM_PUBLISH_ENABLED!=='true')return {ok:false,reason:'disabled',detail:'Envio desativado.'};
  if(!validSignedMedia(videoUrl)||caption.length>2200)return {ok:false,reason:'invalid',detail:'Vídeo ou legenda inválida.'};
  const ctx=await context(brand);
  if(!ctx)return {ok:false,reason:'identity',detail:'Conta não validada.'};
  return post(ctx,'media',new URLSearchParams({media_type:'REELS',video_url:videoUrl,caption}));
}
export async function createCarouselImageChild(brand:InstagramBrand,imageUrl:string):Promise<Result<string>> {
  if(process.env.INSTAGRAM_PUBLISH_ENABLED!=='true')return {ok:false,reason:'disabled',detail:'Envio desativado.'};
  if(!validSignedMedia(imageUrl))return {ok:false,reason:'invalid',detail:'Imagem inválida.'};
  const ctx=await context(brand);
  if(!ctx)return {ok:false,reason:'identity',detail:'Conta não validada.'};
  return post(ctx,'media',new URLSearchParams({image_url:imageUrl,is_carousel_item:'true'}));
}
/** Call only after all ordered child IDs have been persisted and confirmed FINISHED. */
export async function createCarouselContainer(brand:InstagramBrand,children:string[],caption:string):Promise<Result<string>> {
  if(process.env.INSTAGRAM_PUBLISH_ENABLED!=='true')return {ok:false,reason:'disabled',detail:'Envio desativado.'};
  if(children.length<2||children.length>10||new Set(children).size!==children.length||!children.every(validId)||caption.length>2200)return {ok:false,reason:'invalid',detail:'Carrossel inválido.'};
  const ctx=await context(brand);
  if(!ctx)return {ok:false,reason:'identity',detail:'Conta não validada.'};
  return post(ctx,'media',new URLSearchParams({media_type:'CAROUSEL',children:children.join(','),caption}));
}
