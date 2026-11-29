import Link from 'next/link';
import { MessageCircle, Send, Inbox } from 'lucide-react';
import { requireModule } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { SubmitButton } from '@/components/SubmitButton';
import { updateInboxState } from './inbox-actions';
import { ResponseReview } from './ResponseReview';
import { groupInboxEvents,type InboxEvent } from '@/lib/instagram/inbox-threads';
import type { InstagramBrand } from '@/lib/instagram/connection';
const states:Record<string,string>={received:'Novo',reviewed:'Revisado',ignored:'Ignorado'};
export async function InstagramInbox({brand,kind,state,eventId}:{brand:InstagramBrand;kind?:string;state?:string;eventId?:string}){
 const {profile}=await requireModule('marketing');if(profile.role!=='admin')return null;
 const filter=kind==='comment'||kind==='message'?kind:'all';
 const status=state&&Object.hasOwn(states,state)?state:'all';
 const db=createAdminClient();
 let query=db.from('instagram_inbound_events').select('id,kind,text,state,received_at,occurred_at,media_id,actor_id').eq('brand',brand);
 if(filter!=='all')query=query.eq('kind',filter);
 if(status!=='all')query=query.eq('state',status);
 const {data,error}=await query.order('received_at',{ascending:false}).limit(100);
 const href=(k:string,s:string)=>'/marketing?brand='+brand+'&tab=inbox&inboxKind='+k+'&inboxState='+s;
 const threads=groupInboxEvents((data??[]) as InboxEvent[]);
 const selected=eventId&&/^[0-9a-f-]{36}$/i.test(eventId)?eventId:null;
 const enabled=process.env.INSTAGRAM_WEBHOOK_INGEST_ENABLED==='true';
 return <section className="space-y-4"><div className="card flex items-start gap-3"><Inbox className="h-5 w-5 shrink-0 text-muted"/><div><h3 className="font-semibold">Caixa de entrada do Instagram</h3><p className="text-sm text-muted mt-1">{enabled?'Recebimento configurado; confirme a entrega real na Meta.':'Recebimento de eventos ainda desativado.'} Esta área organiza eventos recebidos; ainda não envia mensagens nem marca como lido no Instagram.</p></div></div>
 <div className="flex flex-wrap gap-2">{[['all','Todos'],['comment','Comentários'],['message','Direct']].map(([key,label])=><Link key={key} href={href(key,status)} className={'btn btn-sm '+(filter===key?'!bg-lime !text-black':'')}>{label}</Link>)}</div>
 <div className="flex flex-wrap gap-2">{[['all','Todas as situações'],...Object.entries(states)].map(([key,label])=><Link key={key} href={href(filter,key)} className={'btn btn-sm '+(status===key?'!bg-lime !text-black':'')}>{label}</Link>)}</div>
 {selected&&<ResponseReview brand={brand} eventId={selected}/>}
 {error?<p className="card text-sm text-muted">Armazenamento de eventos ainda indisponível.</p>:(data??[]).length===0?<p className="card text-sm text-muted">Nenhum evento encontrado.</p>:<div className="grid gap-3 lg:grid-cols-[320px_1fr]"><aside className="space-y-2">{threads.map((thread,i)=><a key={thread.key} href={'#thread-'+i} className="card block !p-3"><div className="flex items-center gap-2">{thread.kind==='message'?<Send className="h-4 w-4"/>:<MessageCircle className="h-4 w-4"/>}<span className="text-sm font-semibold">{thread.kind==='message'?'Direct':'Comentário'} · {thread.actor?'Contato '+thread.actor.slice(-6):'Contato não identificado'}</span>{thread.unread>0&&<span className="badge ml-auto">{thread.unread}</span>}</div><p className="mt-2 text-xs text-muted truncate">{thread.latest.text}</p></a>)}</aside><div className="space-y-4">{threads.map((thread,i)=><details key={thread.key} id={'thread-'+i} open={i===0} className="card"><summary className="cursor-pointer text-sm font-semibold">{thread.kind==='message'?'Conversa':'Comentários'} · {thread.items.length} evento(s){thread.mediaId?' · Publicação '+thread.mediaId:''}</summary><div className="mt-3 space-y-3">{thread.items.map(r=><article key={r.id} className="rounded-lg border border-line p-3 space-y-2"><div className="flex items-center justify-between gap-2 text-xs text-muted"><span>{new Date(r.occurred_at??r.received_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</span><span>{states[r.state]??r.state}</span></div><p className="whitespace-pre-wrap break-words text-sm">{r.text}</p><div className="flex flex-wrap gap-2"><Link className="btn btn-sm" href={href(filter,status)+'&inboxEvent='+r.id}>Revisar respostas</Link>{(['received','reviewed','ignored'] as const).filter(s=>s!==r.state).map(s=><form key={s} action={updateInboxState.bind(null,brand,r.id,s)}><SubmitButton className="btn btn-sm">{s==='received'?'Reabrir':s==='reviewed'?'Marcar revisado':'Ignorar internamente'}</SubmitButton></form>)}</div></article>)}</div></details>)}</div></div>}
 <p className="text-xs text-muted">Até 100 eventos recentes da marca selecionada. Directs agrupados por contato e comentários por contato/publicação; os filtros podem ocultar parte da conversa. Anexos e envio de respostas serão adicionados após validar as entregas reais.</p></section>;
}
