import Link from 'next/link';
import {ArrowRight,Clock,Flame,Inbox,Bot} from 'lucide-react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {commercialPriorities,type PriorityLead,type PriorityQualification,type HumanInteraction} from '@/lib/prospecting/commercial-priorities';
import {dateTimeBR} from '@/lib/format';
export async function CommercialPriorities({supabase,compact=false}:{supabase:SupabaseClient;compact?:boolean}){
 const [leads,runs]=await Promise.all([
 supabase.from('leads').select('id,name,company,last_contact_at,next_action,next_action_at,created_at,form_origin,pipeline_stages!inner(kind)',{count:'exact'}).eq('pipeline_stages.kind','open').order('created_at',{ascending:false}).limit(300),
 supabase.from('prospect_pilot_runs').select('id,run_day,status,created,min_score').order('run_day',{ascending:false}).limit(1)
 ]);
 const rows=(leads.data??[]) as unknown as PriorityLead[];
 const quals=rows.length?await supabase.from('lead_qualifications').select('lead_id,score,fit,answered_at').in('lead_id',rows.map(l=>l.id)).eq('status','respondido').order('answered_at',{ascending:false}).limit(1000):{data:[],error:null};
 const contacts=rows.length?await supabase.from('lead_interactions').select('lead_id,kind,created_at',{count:'exact'}).in('lead_id',rows.map(l=>l.id)).in('kind',['ligacao','whatsapp','email','reuniao']).order('created_at',{ascending:false}).limit(1000):{data:[],error:null,count:0};
 const unavailable=!!(leads.error||quals.error||contacts.error||(contacts.count??0)>1000||(quals.data??[]).length>=1000);
 const items=unavailable?[]:commercialPriorities(rows,(quals.data??[]) as PriorityQualification[],new Date(),(contacts.data??[]) as HumanInteraction[]);
 const run=runs.data?.[0];let ready:number|null=null;
 if(run&&!runs.error){const q=await supabase.from('prospects').select('id',{count:'exact',head:true}).eq('pilot_run_id',run.id).gte('score',run.min_score).is('analysis_error',null).not('analyzed_at','is',null).is('lead_id',null).in('status',['analisado','aprovado']);if(!q.error)ready=q.count;}
 const labels={due:'Acompanhamento pendente',hot:'Prioridade · questionário',inbound:'Novo pedido'};
 const icons={due:Clock,hot:Flame,inbound:Inbox};
 const limit=compact?3:12;
 return <section className="card mb-5 space-y-4"><div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">Prioridades comerciais</h2><p className="text-xs text-muted mt-1">Ações que precisam da equipe agora. Atualizado ao abrir a página.</p></div>{compact&&<Link href="/alertas" className="btn btn-sm">Ver central <ArrowRight className="h-4 w-4"/></Link>}</div>
 <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{([{key:'due',label:'Acompanhamentos'},{key:'hot',label:'Questionários prioritários'},{key:'inbound',label:'Novos pedidos'}] as const).map(x=><div key={x.key} className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{x.label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{unavailable?'—':items.filter(i=>i.kind===x.key).length}</p></div>)}<div className="rounded-xl border border-line p-3"><p className="text-xs text-muted">Último piloto · triagem</p><p className="mt-1 text-xl font-semibold tabular-nums">{runs.error?'—':run?ready??'—':0}</p></div></div>
 {unavailable?<p className="text-sm text-warn">Não foi possível confirmar todas as prioridades e o histórico de contato do CRM.</p>:items.length?<div className="divide-y divide-line">{items.slice(0,limit).map(i=>{const I=icons[i.kind];return <Link key={i.id} href={i.href} className="flex items-center gap-3 py-3 hover:bg-subtle rounded-lg"><span className={'grid h-9 w-9 shrink-0 place-items-center rounded-xl '+(i.kind==='due'?'bg-amber-500/10 text-warn':i.kind==='hot'?'bg-lime/15 text-ok':'bg-sky-500/10 text-sky-500')}><I className="h-4 w-4"/></span><div className="min-w-0 flex-1"><p className="text-sm font-medium truncate">{i.title}</p><p className="text-xs text-muted">{labels[i.kind]} · {i.description}</p><p className="text-[11px] text-muted">{dateTimeBR(i.at)}</p></div><ArrowRight className="h-4 w-4 shrink-0 text-muted"/></Link>})}</div>:<p className="text-sm text-muted">Nenhuma prioridade de CRM nos registros consultados.</p>}
 {run&&<Link href="/prospeccao/piloto" className="flex items-center gap-3 rounded-xl border border-line p-3 hover:bg-subtle"><Bot className="h-5 w-5 shrink-0 text-muted"/><div className="flex-1"><p className="text-sm font-medium">Última execução do piloto · {run.run_day}</p><p className="text-xs text-muted">{run.status==='failed'?'Execução falhou; conferir histórico.':run.status==='running'?'Execução iniciada; conferir histórico.':(ready===null?'Triagem indisponível':ready+' empresas acima da pontuação mínima')+' · verificar no radar antes de abordar.'}</p></div><ArrowRight className="h-4 w-4"/></Link>}
 <p className="text-[11px] text-muted">Questionários: pontuação própria do formulário, não Lead Score comercial manual. Cada lead aparece uma vez. CRM: {rows.length} de {leads.count??'total indisponível'} leads abertos (até 300); triagem do piloto não confirma intenção de compra.</p></section>;
}
