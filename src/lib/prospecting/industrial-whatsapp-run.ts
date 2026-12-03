import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {isIndustrialCampaign} from './industrial';
import {readIndustrialReview,savedIndustrialDrafts} from './industrial-review';
import {readIndustrialSequence,advanceSequence} from './industrial-sequence';
import {readIndustrialWhatsapp,whatsappStage,type IndustrialWhatsapp} from './industrial-whatsapp';
import {isSuppressed,type RadarRow,type Suppression} from './consultative';
import {normPhone} from '@/lib/domain';
export function whatsappConfigured(){
 const e=process.env;
 return !!(e.INDUSTRIAL_WA_TOKEN&&/^\d+$/.test(e.INDUSTRIAL_WA_PHONE_ID??'')&&/^v\d+\.\d+$/.test(e.INDUSTRIAL_WA_GRAPH_VERSION??'')&&e.INDUSTRIAL_WA_APP_SECRET&&e.INDUSTRIAL_WA_VERIFY_TOKEN&&[e.INDUSTRIAL_WA_INITIAL_TEMPLATE,e.INDUSTRIAL_WA_D3_TEMPLATE,e.INDUSTRIAL_WA_D7_TEMPLATE].every(n=>/^[a-z0-9_]+$/.test(n??'')));
}
type Row={prospect_id:string;updated_at:string;score_evidence:Record<string,unknown>;fit:string;interest:string;next_action:string};
async function cas(db:SupabaseClient,row:Row,patch:Record<string,unknown>){
 const {data,error}=await db.from('prospect_qualifications').update({score_evidence:{...row.score_evidence,...patch},updated_at:new Date().toISOString()}).eq('prospect_id',row.prospect_id).eq('updated_at',row.updated_at).select('prospect_id,updated_at,score_evidence,fit,interest,next_action').maybeSingle();
 if(error)throw Error('Falha no registro da sequência');return data as Row|null;
}
async function getRow(db:SupabaseClient,id:string){
 const r=await db.from('prospect_qualifications').select('prospect_id,updated_at,score_evidence,fit,interest,next_action').eq('prospect_id',id).maybeSingle();
 if(r.error)throw Error('Qualificação indisponível');return r.data as Row|null;
}
export async function stopWhatsappReply(db:SupabaseClient,event:{phone:string;at:string;optOut:boolean}){
 const {data,error}=await db.from('prospect_qualifications').select('prospect_id,updated_at,score_evidence,fit,interest,next_action').eq('score_evidence->industrialWhatsapp->>phone',event.phone).limit(100);
 if(error||(data??[]).length>=100)throw Error('Falha ao localizar resposta');
 for(const initial of (data??[]) as Row[]){let row:Row|null=initial;let done=false;
 for(let attempt=0;attempt<3&&row;attempt++){const w=readIndustrialWhatsapp(row.score_evidence);if(!w||w.phone!==event.phone||Date.parse(event.at)<Date.parse(w.consentAt)){done=true;break;}
 const next={...w,enabled:false,repliedAt:w.repliedAt??event.at,revokedAt:event.optOut?w.revokedAt??event.at:w.revokedAt};
 const seq=readIndustrialSequence(row.score_evidence);
 if(await cas(db,row,{industrialWhatsapp:next,...(seq&&!seq.stoppedAt?{industrialSequence:{...seq,stoppedAt:event.at}}:{})})){const notice=await db.from('notifications').upsert({title:event.optOut?'WhatsApp · descadastro':'WhatsApp · resposta recebida',body:'A sequência industrial foi pausada. Confira a conversa antes de qualquer novo contato.',link:'/prospeccao/'+row.prospect_id,severity:'info',audience:'comercial',dedupe_key:'industrial-wa-reply:'+row.prospect_id+':'+event.at},{onConflict:'dedupe_key',ignoreDuplicates:true});if(notice.error)throw Error('Falha ao registrar notificação');done=true;break;}row=await getRow(db,row.prospect_id);
 }if(!done)throw Error('Resposta concorrente; tentar novamente');}
}
export async function runIndustrialWhatsapp(db:SupabaseClient,now=new Date()){
 if(process.env.INDUSTRIAL_WA_SEND_ENABLED!=='true'||!whatsappConfigured())return {skipped:'WhatsApp industrial desabilitado ou pendente'};
 const {data:blocks,error:be}=await db.from('suppression_list').select('email,domain,phone').limit(1000);
 if(be||(blocks??[]).length>=1000)throw Error('Bloqueios indisponíveis');
 const q=await db.from('prospect_qualifications').select('prospect_id,updated_at,score_evidence,fit,interest,next_action').eq('score_evidence->industrialWhatsapp->>enabled','true').limit(100);
 if(q.error||(q.data??[]).length>=100)throw Error('Fila indisponível ou acima do limite de segurança');
 let accepted=0,uncertain=0;
 for(const row of (q.data??[]) as Row[]){
 if(accepted+uncertain>=5)break;
 const w=readIndustrialWhatsapp(row.score_evidence),s=readIndustrialSequence(row.score_evidence),review=readIndustrialReview(row.score_evidence);
 if(!w||!review)continue;
 const {data:p,error}=await db.from('prospects').select('*,prospect_campaigns(name)').eq('id',row.prospect_id).maybeSingle();
 const c=Array.isArray(p?.prospect_campaigns)?p?.prospect_campaigns[0]:p?.prospect_campaigns;
 if(error||!p||!isIndustrialCampaign(c?.name))continue;
 const blocked=!!p.lead_id||!['novo','analisado','aprovado','contatado'].includes(p.status)||row.fit==='poor'||['interested','not_now','not_interested'].includes(row.interest)||row.next_action==='none'||isSuppressed(p as RadarRow,(blocks??[]) as Suppression[])||(blocks??[]).some(x=>normPhone(x.phone)===normPhone(w.phone));
 const stage=whatsappStage(w,s,blocked,now);
 if(!stage||!savedIndustrialDrafts(p.name,review,blocked).length)continue;
 const samePhone=await db.from('prospect_qualifications').select('prospect_id,score_evidence').eq('score_evidence->industrialWhatsapp->>phone',w.phone).limit(100);
 if(samePhone.error||(samePhone.data??[]).length>=100||(samePhone.data??[]).some(x=>x.prospect_id!==row.prospect_id))continue; // ambiguous recipient; fail closed
 const claim:IndustrialWhatsapp={...w,claim:{stage,at:now.toISOString(),state:'reserved',providerId:null}};
 const reserved=await cas(db,row,{industrialWhatsapp:claim});if(!reserved)continue;
 // No automatic retry after the reservation: a timeout may mean the provider accepted the message.
 const fresh=await getRow(db,row.prospect_id);if(!fresh||fresh.updated_at!==reserved.updated_at)continue;
 const name=stage==='initial'?process.env.INDUSTRIAL_WA_INITIAL_TEMPLATE:stage==='followup3'?process.env.INDUSTRIAL_WA_D3_TEMPLATE:process.env.INDUSTRIAL_WA_D7_TEMPLATE;
 const parameters=[p.name.slice(0,80),...(stage==='initial'?[review.observation]:[])].map(text=>({type:'text',text:text.replace(/\s+/g,' ').trim()}));
 let providerId:string|null=null;
 try{const r=await fetch('https://graph.facebook.com/'+process.env.INDUSTRIAL_WA_GRAPH_VERSION+'/'+process.env.INDUSTRIAL_WA_PHONE_ID+'/messages',{method:'POST',signal:AbortSignal.timeout(6500),headers:{Authorization:'Bearer '+process.env.INDUSTRIAL_WA_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to:w.phone,type:'template',template:{name,language:{code:'pt_BR'},components:[{type:'body',parameters}]}})});const j=await r.json();if(r.ok&&typeof j.messages?.[0]?.id==='string')providerId=j.messages[0].id;}catch{/* uncertain */}
 if(providerId)accepted++;else uncertain++;
 const latest=await getRow(db,row.prospect_id);if(!latest)continue;
 const current=readIndustrialWhatsapp(latest.score_evidence);if(!current||current.claim?.at!==claim.claim?.at||current.claim?.state!=='reserved')continue;
 const next={...current,enabled:current.enabled&&!!providerId,claim:{...claim.claim!,state:providerId?'accepted' as const:'uncertain' as const,providerId}};
 const seq=providerId?advanceSequence(s,stage,'whatsapp',false,now):null;
 if(seq&&(current.repliedAt||current.revokedAt||!current.enabled))seq.stoppedAt=current.repliedAt??current.revokedAt??new Date().toISOString();
 await cas(db,latest,{industrialWhatsapp:next,...(seq?{industrialSequence:seq}:{})});
 }
 return {accepted,uncertain};
}
