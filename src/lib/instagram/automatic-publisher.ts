import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { advancePublication } from './publication-runner';

/** Future worker entry point. Not called by the current once-daily cron. */
export async function processDuePublications(db:SupabaseClient,now=new Date()) {
  if(process.env.INSTAGRAM_PUBLISH_ENABLED!=='true'||process.env.INSTAGRAM_AUTOMATIC_PUBLISH_ENABLED!=='true')return {enabled:false,processed:0};
  const {data:manual,error:manualError}=await db.from('editorial_publish_queue').select('id').eq('brand','muvens').eq('platform','instagram').eq('publication_mode','manual').eq('state','published').not('published_media_id','is',null).limit(1);
  if(manualError||!manual?.length)return {enabled:false,processed:0,reason:'manual_validation_required'};
  const {data,error}=await db.from('editorial_publish_queue').select('id,state').eq('brand','muvens').eq('platform','instagram').eq('publication_mode','automatic').not('armed_at','is',null).not('armed_by','is',null).in('state',['prepared','container_ready']).gte('scheduled_at',new Date(now.getTime()-15*60000).toISOString()).lte('scheduled_at',now.toISOString()).order('scheduled_at').limit(3);
  if(error)return {enabled:true,processed:0,reason:'queue_unavailable'};
  const outcomes:Record<string,number>={};
  for(const row of data??[]){
    const result=await advancePublication(db,row.id,'automatic',row.state==='prepared'?'prepared':'container_ready');
    outcomes[result.state]=(outcomes[result.state]??0)+1;
  }
  return {enabled:true,processed:data?.length??0,outcomes};
}
