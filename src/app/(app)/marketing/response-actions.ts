'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireModule,flash } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { planResponses,type ResponseEvent } from '@/lib/instagram/response-planner';
const back=(brand:string)=>'/marketing?brand='+brand+'&tab=inbox';
async function authorize(brand:string,id:string){
 const s=await requireModule('marketing');
 if(s.profile.role!=='admin'||!['muvens','guria'].includes(brand)||!z.string().uuid().safeParse(id).success)flash('/marketing','err','Sem acesso.');
 return s;
}
export async function prepareEventResponses(brand:string,id:string){
 const s=await authorize(brand,id);const db=createAdminClient();
 const {data:event,error}=await db.from('instagram_inbound_events').select('id,brand,kind,actor_id,media_id,text,state').eq('brand',brand).eq('id',id).maybeSingle();
 if(error||!event)flash(back(brand),'err','Evento indisponível.');
 const {data:flows,error:flowError}=await db.from('instagram_automation_flows').select('id,brand,definition').eq('brand',brand).eq('status','draft').limit(101);
 if(flowError||!flows||flows.length>100)flash(back(brand),'err','Não foi possível avaliar todos os rascunhos.');
 const plan=planResponses(brand,event as ResponseEvent,flows);
 if(!plan.ok||!plan.actions.length)flash(back(brand),'err',plan.reason);
 const {error:writeError}=await db.from('instagram_response_queue').insert(plan.actions.map(a=>({...a,created_by:s.user.id})));
 if(writeError)flash(back(brand),'err',writeError.code==='23505'?'Já existem ações para este evento. Nenhuma duplicata criada.':'Não foi possível preparar ações.');
 revalidatePath('/marketing');flash(back(brand),'ok','Ações preparadas para revisão. Nenhuma mensagem enviada.');
}
export async function reviewEventResponse(brand:string,id:string,state:'approved'|'cancelled'){
 const s=await authorize(brand,id);
 if(!['approved','cancelled'].includes(state))flash(back(brand),'err','Situação inválida.');
 const {data,error}=await createAdminClient().from('instagram_response_queue').update({state,reviewed_by:s.user.id,reviewed_at:new Date().toISOString()}).eq('brand',brand).eq('id',id).in('state',state==='approved'?['draft']:['draft','approved']).select('id').maybeSingle();
 if(error||!data)flash(back(brand),'err','Não foi possível revisar a ação.');
 revalidatePath('/marketing');flash(back(brand),'ok','Revisão registrada. Nenhuma ação externa executada.');
}
export async function linkInstagramLead(brand:string,eventId:string,fd:FormData){
 const s=await authorize(brand,eventId);
 if(brand!=='muvens')flash(back(brand),'err','CRM disponível apenas para Muvens.');
 const leadId=z.string().uuid().safeParse(fd.get('leadId'));
 if(!leadId.success)flash(back(brand),'err','Selecione um lead existente.');
 const db=createAdminClient();
 const {data:event,error}=await db.from('instagram_inbound_events').select('actor_id').eq('brand',brand).eq('id',eventId).maybeSingle();
 if(error||!event?.actor_id)flash(back(brand),'err','Contato não identificado.');
 const {data:lead,error:leadError}=await s.supabase.from('leads').select('id').eq('id',leadId.data).maybeSingle();
 if(leadError||!lead)flash(back(brand),'err','Lead inexistente ou sem acesso.');
 const {error:writeError}=await db.from('instagram_contact_leads').insert({brand,actor_id:event.actor_id,lead_id:lead.id,linked_by:s.user.id});
 if(writeError)flash(back(brand),'err',writeError.code==='23505'?'Contato já vinculado. Nenhum vínculo substituído.':'Falha ao vincular.');
 revalidatePath('/marketing');flash(back(brand),'ok','Contato vinculado ao lead existente.');
}
