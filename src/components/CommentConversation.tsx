import { LockKeyhole, Users, Building2 } from 'lucide-react';
import { personName } from '@/lib/people';
type Author={full_name?:string|null;email?:string|null};
export type ConversationComment={id:string;author_id:string|null;body:string;created_at:string;from_client:boolean;client_visible:boolean;author?:Author|Author[]|null};
const day=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'long',year:'numeric'});
const clock=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function commentIdentity(c:ConversationComment,viewerId:string){
 const mine=!!c.author_id&&c.author_id===viewerId;
 const author=Array.isArray(c.author)?c.author[0]:c.author;
 return {mine,name:mine?'Você':personName(author,c.from_client?'Cliente':'Usuário'),visibility:c.from_client?'Cliente':c.client_visible?'Visível ao cliente':'Interno'};
}
/** Only renders comments supplied by the authorized parent. Visibility and write policies are unchanged. */
export function CommentConversation({comments,viewerId}:{comments:ConversationComment[];viewerId:string}){
 const ordered=[...comments].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id));
 let previousDay='';
 return <div className="rounded-2xl border border-line bg-subtle/50 px-3 py-4 sm:px-4" aria-label="Histórico da conversa">
 {ordered.length===0?<p className="py-7 text-center text-sm text-muted">Nenhum comentário ainda. Inicie a conversa abaixo.</p>:<ol className="space-y-3">{ordered.map(c=>{
 const {mine,name,visibility}=commentIdentity(c,viewerId);const date=new Date(c.created_at);const valid=Number.isFinite(date.getTime());const d=valid?day.format(date):'Data indisponível';const newDay=d!==previousDay;previousDay=d;
 const Icon=c.from_client?Building2:c.client_visible?Users:LockKeyhole;
 return <li key={c.id}>{newDay&&<div className="mb-4 flex justify-center"><span className="rounded-full bg-card border border-line px-3 py-1 text-[11px] text-muted">{d}</span></div>}
 <div className={'flex items-end gap-2 '+(mine?'justify-end':'justify-start')}>
 {!mine&&<span aria-hidden className={'grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-semibold '+(c.from_client?'bg-sky-600 text-white':'border border-line bg-card text-fg')}>{name.trim().charAt(0).toUpperCase()}</span>}
 <article className={'min-w-0 max-w-[86%] sm:max-w-[78%] rounded-2xl border px-3 py-2.5 '+(mine?'rounded-br-sm border-lime/40 bg-lime/20':'rounded-bl-sm border-line bg-card')}>
 <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="text-xs font-semibold">{name}</span><span className="inline-flex items-center gap-1 text-[10px] text-muted"><Icon className="h-3 w-3" aria-hidden/>{visibility}</span></div>
 <p className="mt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm leading-relaxed">{c.body}</p>
 <p className="mt-1 text-right text-[10px] tabular-nums text-muted"><time dateTime={valid?c.created_at:undefined}>{valid?clock.format(date):'—'}</time></p>
 </article>
 </div></li>;
 })}</ol>}
 </div>;
}
