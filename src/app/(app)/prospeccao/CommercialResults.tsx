import Link from 'next/link';
import type {SupabaseClient} from '@supabase/supabase-js';
import {commercialResults,type Prospect,type Message,type Proposal,type Contract,type QualificationRow} from '@/lib/prospecting/commercial-results';
import {money} from '@/lib/format';
type Result<T>={data:T[]|null;error:unknown};
const cap=1000;
const bad=<T,>(r:Result<T>)=>!!r.error||(r.data??[]).length>=cap;
const chunks=(ids:string[])=>Array.from({length:Math.ceil(ids.length/100)},(_,i)=>ids.slice(i*100,i*100+100));
export async function CommercialResults({supabase,period}:{supabase:SupabaseClient;period:string}){
 const days=period==='30'?30:period==='90'?90:null;
 let pq=supabase.from('prospects').select('id,source,status,lead_id,analyzed_at,analysis_error,report_first_viewed_at').neq('source','inbound').order('id').limit(cap);
 if(days)pq=pq.gte('created_at',new Date(Date.now()-days*86400000).toISOString());
 const p=await pq;
 const ps=(p.data??[]) as Prospect[];
 const ids=ps.map(x=>x.id), links=[...new Set(ps.flatMap(x=>x.lead_id?[x.lead_id]:[]))];
 const messages:Message[]=[],qualifications:QualificationRow[]=[],leadIds:string[]=[],proposals:Proposal[]=[],contracts:Contract[]=[];
 let issue=bad(p);
 if(!issue){
 for(const c of chunks(ids)){
 const [m,q]=await Promise.all([supabase.from('outreach_messages').select('prospect_id,channel,status,sent_at').in('prospect_id',c).eq('status','enviada').limit(cap),supabase.from('prospect_qualifications').select('prospect_id,fit,interest').in('prospect_id',c).limit(cap)]);
 issue||=bad(m)||bad(q);messages.push(...((m.data??[]) as Message[]));qualifications.push(...((q.data??[]) as QualificationRow[]));
 }
 for(const c of chunks(links)){
 const [l,pr]=await Promise.all([supabase.from('leads').select('id').in('id',c).limit(cap),supabase.from('proposals').select('id,lead_id,status,sent_at,total_value').in('lead_id',c).limit(cap)]);
 issue||=bad(l)||bad(pr);leadIds.push(...(l.data??[]).map(x=>x.id));proposals.push(...((pr.data??[]) as Proposal[]));
 }
 for(const c of chunks(proposals.map(x=>x.id))){
 const r=await supabase.from('contracts').select('id,proposal_id,status,signed_at,total_value').in('proposal_id',c).limit(cap);
 issue||=bad(r);contracts.push(...((r.data??[]) as Contract[]));
 }
 }
 const r=commercialResults({prospects:ps,messages,leadIds,proposals,contracts,qualifications});
 const stats=[['Empresas encontradas',r.found],['Diagnósticos concluídos',r.analyzed],['Boa aderência confirmada',r.goodFit],['Interesse declarado',r.interested],['Empresas com envio registrado',r.contacted],['Status atual: respondeu',r.responseNow],['Leads vinculados no CRM',r.leads],['Propostas com envio registrado',r.sentProposals],['Propostas aceitas',r.accepted],['Contratos assinados',r.signed]];
 return <div className="space-y-5"><section className="card"><div className="flex flex-wrap gap-3 items-start justify-between"><div><h2 className="text-lg font-semibold">Resultados da prospecção direta</h2><p className="text-sm text-muted mt-1">Acompanhamento das empresas cadastradas no período, com seus resultados registrados até hoje.</p></div><div className="flex gap-2">{[['all','Todos'],['30','30 dias'],['90','90 dias']].map(([k,l])=><Link key={k} href={'/prospeccao?tab=resultados&per='+k} className={'btn btn-sm '+((days?String(days):'all')===k?'btn-primary':'')}>{l}</Link>)}</div></div><p className="text-xs text-muted mt-3">Apenas registros diretos e vinculados; exclui inbound. Não é uma série histórica nem conta reuniões inferidas. Valores de propostas e contratos não representam receita recebida. Sujeito às permissões do perfil.</p></section>
 {issue?<section className="card text-sm text-warn">Dados indisponíveis ou acima do limite de consulta. Reduza o período ou revise as permissões; não exibimos totais parciais como definitivos.</section>:<><div className="grid grid-cols-2 lg:grid-cols-5 gap-3">{stats.map(([label,n])=><div key={label} className="card"><p className="text-xs text-muted">{label}</p><p className="text-2xl font-semibold mt-2">{n}</p></div>)}</div>
 <div className="grid gap-3 md:grid-cols-3">{[['Propostas em aberto',r.openValue],['Propostas aceitas',r.acceptedValue],['Valor dos contratos assinados',r.signedValue]].map(([label,v])=><div key={label} className="card"><p className="text-xs text-muted">{label}</p><p className="text-xl font-semibold mt-2">{money(Number(v))}</p></div>)}</div>
 <section className="card"><h3 className="font-semibold">Atividade registrada</h3><div className="grid gap-3 sm:grid-cols-4 mt-3">{[['E-mails enviados',r.email],['WhatsApp registrado',r.whatsapp],['Diagnósticos com abertura',r.opened],['Erros de análise',r.analysisErrors]].map(([l,n])=><div key={l} className="border border-line rounded-xl p-3"><p className="text-xs text-muted">{l}</p><p className="text-xl font-semibold">{n}</p></div>)}</div><p className="text-xs text-muted mt-3">Aberturas podem incluir leitores automáticos. Respostas refletem status atual, não o histórico completo. Contatos realizados fora do sistema precisam ser registrados para aparecer aqui.</p></section></>}
 </div>;
}
