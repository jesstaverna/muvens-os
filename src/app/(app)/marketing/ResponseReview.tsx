import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireModule } from '@/lib/session';
import { SubmitButton } from '@/components/SubmitButton';
import { prepareEventResponses,reviewEventResponse,linkInstagramLead } from './response-actions';
import type { InstagramBrand } from '@/lib/instagram/connection';
const labels:Record<string,string>={comment_reply:'Resposta pública',private_reply:'Resposta privada',direct_reply:'Direct',crm_tag:'Etiqueta CRM'};
const states:Record<string,string>={draft:'Aguardando revisão',approved:'Aprovado · não executado',cancelled:'Cancelado'};
export async function ResponseReview({brand,eventId}:{brand:InstagramBrand;eventId:string}){
 const {profile,supabase}=await requireModule('marketing');if(profile.role!=='admin')return null;
 const db=createAdminClient();
 const {data:event,error}=await db.from('instagram_inbound_events').select('id,kind,text,actor_id,state').eq('brand',brand).eq('id',eventId).maybeSingle();
 if(error||!event)return <div className="card text-sm text-muted">Evento indisponível.</div>;
 const {data:queue,error:queueError}=await db.from('instagram_response_queue').select('id,action_type,content,state,step_index').eq('brand',brand).eq('event_id',eventId).order('step_index').limit(100);
 const linked=brand==='muvens'&&event.actor_id?await db.from('instagram_contact_leads').select('lead_id').eq('brand',brand).eq('actor_id',event.actor_id).maybeSingle():null;
 const leads=brand==='muvens'&&event.actor_id&&!linked?.data&&!linked?.error?await supabase.from('leads').select('id,name').order('created_at',{ascending:false}).limit(100):null;
 return <section className="card space-y-4"><div><h3 className="font-semibold">Revisar respostas sugeridas</h3><p className="text-xs text-muted">Nenhum envio real habilitado. Aprovar apenas registra a revisão.</p></div><p className="rounded-lg bg-subtle p-3 text-sm whitespace-pre-wrap break-words">{event.text}</p>
 {queueError?<p className="text-xs text-muted">Fila de revisão ainda indisponível.</p>:!queue?.length?<form action={prepareEventResponses.bind(null,brand,eventId)}><SubmitButton>Preparar ações dos rascunhos</SubmitButton></form>:queue.map(r=><article key={r.id} className="rounded-lg border border-line p-3 space-y-2"><div className="flex items-center justify-between gap-2"><b className="text-sm">{labels[r.action_type]}</b><span className="text-xs text-muted">{states[r.state]}</span></div><p className="text-sm whitespace-pre-wrap break-words">{r.content}</p><div className="flex gap-2">{r.state==='draft'&&<form action={reviewEventResponse.bind(null,brand,r.id,'approved')}><SubmitButton className="btn btn-sm">Aprovar rascunho</SubmitButton></form>}{r.state!=='cancelled'&&<form action={reviewEventResponse.bind(null,brand,r.id,'cancelled')}><SubmitButton className="btn btn-sm">Cancelar</SubmitButton></form>}</div></article>)}
 {brand==='muvens'&&event.actor_id&&<div className="border-t border-line pt-3 space-y-2"><h4 className="font-semibold text-sm">Vínculo com CRM</h4>{linked?.error?<p className="text-xs text-muted">Vínculos indisponíveis.</p>:linked?.data?<Link href={'/crm/'+linked.data.lead_id} className="underline text-sm">Abrir lead vinculado</Link>:leads?.error?<p className="text-xs text-muted">Leads indisponíveis.</p>:<form action={linkInstagramLead.bind(null,brand,eventId)} className="space-y-2"><select name="leadId" required className="input"><option value="">Escolha um lead existente</option>{(leads?.data??[]).map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select><SubmitButton confirm="Vincular este contato ao lead selecionado?">Vincular</SubmitButton><p className="text-xs text-muted">Até 100 leads recentes. Nenhum lead criado automaticamente.</p></form>}</div>}
 </section>;
}
