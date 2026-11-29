import Link from 'next/link';
import { MessageCircle, Send, Inbox } from 'lucide-react';
import { requireModule } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { SubmitButton } from '@/components/SubmitButton';
import { updateInboxState } from './inbox-actions';
import type { InstagramBrand } from '@/lib/instagram/connection';
const states:Record<string,string>={received:'Novo',reviewed:'Revisado',ignored:'Ignorado'};
export async function InstagramInbox({brand,kind,state}:{brand:InstagramBrand;kind?:string;state?:string}){
 const {profile}=await requireModule('marketing');if(profile.role!=='admin')return null;
 const filter=kind==='comment'||kind==='message'?kind:'all';
 const status=state&&Object.hasOwn(states,state)?state:'all';
 const db=createAdminClient();
 let query=db.from('instagram_inbound_events').select('id,kind,text,state,received_at,occurred_at,media_id').eq('brand',brand);
 if(filter!=='all')query=query.eq('kind',filter);
 if(status!=='all')query=query.eq('state',status);
 const {data,error}=await query.order('received_at',{ascending:false}).limit(100);
 const href=(k:string,s:string)=>'/marketing?brand='+brand+'&tab=inbox&inboxKind='+k+'&inboxState='+s;
 const enabled=process.env.INSTAGRAM_WEBHOOK_INGEST_ENABLED==='true';
 return <section className="space-y-4"><div className="card flex items-start gap-3"><Inbox className="h-5 w-5 shrink-0 text-muted"/><div><h3 className="font-semibold">Caixa de entrada do Instagram</h3><p className="text-sm text-muted mt-1">{enabled?'Recebimento configurado; confirme a entrega real na Meta.':'Recebimento de eventos ainda desativado.'} Esta área organiza eventos recebidos; ainda não envia mensagens nem marca como lido no Instagram.</p></div></div>
 <div className="flex flex-wrap gap-2">{[['all','Todos'],['comment','Comentários'],['message','Direct']].map(([key,label])=><Link key={key} href={href(key,status)} className={'btn btn-sm '+(filter===key?'!bg-lime !text-black':'')}>{label}</Link>)}</div>
 <div className="flex flex-wrap gap-2">{[['all','Todas as situações'],...Object.entries(states)].map(([key,label])=><Link key={key} href={href(filter,key)} className={'btn btn-sm '+(status===key?'!bg-lime !text-black':'')}>{label}</Link>)}</div>
 {error?<p className="card text-sm text-muted">Armazenamento de eventos ainda indisponível.</p>:(data??[]).length===0?<p className="card text-sm text-muted">Nenhum evento encontrado.</p>:(data??[]).map(r=><article key={r.id} className="card space-y-3"><div className="flex items-center gap-2">{r.kind==='comment'?<MessageCircle className="h-4 w-4"/>:<Send className="h-4 w-4"/>}<span className="text-sm font-semibold">{r.kind==='comment'?'Comentário':'Direct recebido'}</span><span className="text-xs text-muted ml-auto">{states[r.state]??r.state}</span></div><p className="whitespace-pre-wrap break-words text-sm">{r.text}</p><p className="text-xs text-muted">{new Date(r.occurred_at??r.received_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}{r.media_id?' · Publicação '+r.media_id:''}</p><div className="flex flex-wrap gap-2">{(['received','reviewed','ignored'] as const).filter(s=>s!==r.state).map(s=><form key={s} action={updateInboxState.bind(null,brand,r.id,s)}><SubmitButton className="btn btn-sm">{s==='received'?'Reabrir':s==='reviewed'?'Marcar revisado':'Ignorar internamente'}</SubmitButton></form>)}</div></article>)}
 <p className="text-xs text-muted">Até 100 eventos recentes da marca selecionada. Agrupamento por conversa, anexos, respostas e integração com CRM serão adicionados após validar as entregas reais.</p></section>;
}
