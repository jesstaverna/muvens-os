import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { InstagramBrand } from './connection';
import { sendReviewedReply } from './reply-adapter';
import type { ReplyKind,ReplyEvent } from './reply-policy';
/** Internal primitive. No endpoint or worker invokes it in this batch. */
export async function executeReviewedResponse(db:SupabaseClient,brand:InstagramBrand,id:string){
 if(process.env.INSTAGRAM_REPLY_ENABLED!=='true'||process.env.INSTAGRAM_REPLY_LOGIN_MODE!=='instagram')return {state:'disabled'};
 const claim=await db.rpc('claim_instagram_response',{p_brand:brand,p_id:id});
 if(claim.error||!Array.isArray(claim.data)||claim.data.length!==1)return {state:'unavailable'};
 const row=claim.data[0];
 const persist=async(state:string,extra:Record<string,unknown>)=>{
  const r=await db.from('instagram_response_queue').update({state,...extra}).eq('brand',brand).eq('id',id).eq('state','sending').select('id').maybeSingle();
  return {state:r.error||!r.data?'reconcile':state};
 };
 const {data:event,error}=await db.from('instagram_inbound_events').select('kind,external_id,actor_id,occurred_at,state').eq('brand',brand).eq('id',row.event_id).maybeSingle();
 if(error||!event)return persist('blocked',{last_error:'Evento indisponível.'});
 const r=await sendReviewedReply(brand,row.action_type as ReplyKind,event as ReplyEvent,row.content);
 return r.ok?persist('sent',{provider_id:r.id,sent_at:new Date().toISOString(),last_error:null}):persist(r.state,{last_error:r.detail});
}
