import Link from 'next/link';
import {prospectModalHref} from '@/lib/prospecting/modal-navigation';
import { ArrowRight, CalendarClock, SlidersHorizontal } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isSuppressed,siteEvidence,type RadarRow,type Suppression } from '@/lib/prospecting/consultative';
import {highScore,MIN_VISIBLE_PROSPECT_SCORE} from '@/lib/prospecting/high-score';
import { dateTimeBR } from '@/lib/format';
import { ACTION, type Qualification } from '@/lib/prospecting/qualification';
import {todayBR,PROSPECT_STATUS} from '@/lib/domain';
export type RadarFilters={city:string;niche:string;status:string};
const campaign=(p:RadarRow)=>Array.isArray(p.prospect_campaigns)?p.prospect_campaigns[0]:p.prospect_campaigns;
export async function ConsultativeRadar({supabase,sendingEnabled,filters={city:'',niche:'',status:''}}:{
  supabase:SupabaseClient;sendingEnabled?:boolean;filters?:RadarFilters
}){
 const [res,block,qual]=await Promise.all([
 supabase.from('prospects').select('id,name,category,source,status,website,email,phone,score,analyzed_at,analysis_error,lead_id,analysis,prospect_campaigns(niche,city)') .neq('source','inbound').gt('score',MIN_VISIBLE_PROSPECT_SCORE).order('score',{ascending:false,nullsFirst:false}).limit(500),
 supabase.from('suppression_list').select('email,domain,phone').limit(1000),
 supabase.from('prospect_qualifications').select('prospect_id,fit,interest,next_action,next_date').limit(1000)
 ]);
 const rows=(res.data??[]) as unknown as RadarRow[];
 const blocked=(block.data??[]) as Suppression[];
 const limited=rows.length>=500||blocked.length>=1000;
 const qrows=(qual.data??[]) as (Pick<Qualification,'fit'|'interest'|'next_action'|'next_date'>&{prospect_id:string})[];
 const qmap=new Map(qrows.map(q=>[q.prospect_id,q]));
 const allowed=(p:RadarRow)=>{const q=qmap.get(p.id);return !q||(!['poor'].includes(q.fit)&&!['not_now','not_interested'].includes(q.interest)&&q.next_action!=='none');};
 const unsafe=!!(res.error||block.error||qual.error||blocked.length>=1000||qrows.length>=1000);
 const eligible=unsafe?[]:rows.filter(p=>highScore(p.score)&&allowed(p)&&
   !p.lead_id&&!['descartado','convertido'].includes(p.status)&&!isSuppressed(p,blocked));
 const cities=[...new Set(rows.map(p=>campaign(p)?.city?.trim()).filter((v):v is string=>!!v))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 const niches=[...new Set(rows.map(p=>p.category?.trim()).filter((v):v is string=>!!v))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 const statuses=[...new Set(rows.map(p=>p.status))].filter(st=>st in PROSPECT_STATUS);
 const city=cities.includes(filters.city)?filters.city:'';
 const niche=niches.includes(filters.niche)?filters.niche:'';
 const status=statuses.includes(filters.status)?filters.status:'';
 const visible=eligible.filter(p=>(!city||campaign(p)?.city?.trim()===city)&&
   (!niche||p.category?.trim()===niche)&&(!status||p.status===status))
   .sort((a,b)=>(b.score??0)-(a.score??0)||a.name.localeCompare(b.name,'pt-BR'));
 const shortlist=visible.slice(0,5).map(p=>({p,evidence:siteEvidence(p)}));
 const due=visible.filter(p=>{
   const q=qmap.get(p.id);
   return !!q?.next_date&&q.next_date<=todayBR()&&q.next_action!=='none';
 }).sort((a,b)=>(qmap.get(a.id)!.next_date??'').localeCompare(qmap.get(b.id)!.next_date??''));
 return <div className="space-y-5">
 <section className="card !p-4 sm:!p-5"><div className="flex flex-wrap gap-3 items-start justify-between"><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">Radar de oportunidades</h2><span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-ok">Nota &gt;60/100</span></div><p className="mt-1 text-sm text-muted">Empresas com nota acima de 60 · até 5 destaques para revisar por vez.</p></div><Link href="/prospeccao?tab=campanhas" className="btn btn-sm">Gerenciar buscas</Link></div><p className="mt-3 text-xs text-muted">A nota exibida vem da análise técnica, não de uma estimativa de compra. Verifique o site e o canal comercial antes de abordar. Não é uma fila de disparos.</p>
 {sendingEnabled===true?<div className="mt-3 rounded-xl border border-amber-500/40 p-3 text-sm text-warn">Envio automático existente está ligado. Revise as configurações antes de aprovar qualquer mensagem. <Link className="underline" href="/prospeccao?tab=config">Configurações de envio</Link></div>:<p className="mt-3 text-xs text-muted">{sendingEnabled===false?'Envio automático desligado.':'Configuração de envio não confirmada.'}</p>}
 </section>
 <form action="/prospeccao" method="get" aria-label="Filtrar empresas com nota acima de 60"
   className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-3 sm:p-4">
   <input type="hidden" name="tab" value="radar"/>
   <span className="inline-flex min-w-[130px] flex-1 items-center gap-2 self-center text-xs font-semibold text-muted">
     <SlidersHorizontal className="h-4 w-4 text-lime" aria-hidden/>Refinar oportunidades
   </span>
   <label className="min-w-[145px] flex-1 text-xs text-muted">Cidade
     <select name="radarCity" defaultValue={city} className="input mt-1 !w-full !text-xs">
       <option value="">Todas</option>
       {cities.map(value=><option value={value} key={value}>{value}</option>)}
     </select>
   </label>
   <label className="min-w-[145px] flex-1 text-xs text-muted">Segmento
     <select name="radarNiche" defaultValue={niche} className="input mt-1 !w-full !text-xs">
       <option value="">Todos</option>
       {niches.map(value=><option value={value} key={value}>{value}</option>)}
     </select>
   </label>
   <label className="min-w-[145px] flex-1 text-xs text-muted">Etapa
     <select name="radarStatus" defaultValue={status} className="input mt-1 !w-full !text-xs">
       <option value="">Todas</option>
       {statuses.map(value=><option value={value} key={value}>{PROSPECT_STATUS[value]?.label??value}</option>)}
     </select>
   </label>
   <button type="submit" className="btn btn-sm btn-primary">Aplicar</button>
   {(city||niche||status)&&<Link href="/prospeccao?tab=radar" className="btn btn-sm">Limpar</Link>}
 </form>
 <section className="space-y-3"><div className="flex flex-wrap justify-between items-center"><h3 className="font-semibold">Prioridades para revisar</h3><span className="text-xs text-muted">{shortlist.length} de até 5</span></div>
 {res.error||block.error||qual.error||blocked.length>=1000||qrows.length>=1000?<p className="card text-sm text-warn">Não foi possível confirmar a lista de empresas ou bloqueios. A seleção está indisponível.</p>:shortlist.length===0?<div className="card text-sm text-muted">Ainda não há empresas de contabilidade com diagnóstico de site aproveitável e contato cadastrado. Revise as empresas analisadas ou faça uma nova busca. <Link className="underline" href="/prospeccao?tab=prospectos&grp=todos">Ver prospectos</Link></div>:<div className="grid gap-3 lg:grid-cols-2">{shortlist.map(({p,evidence,rank})=><Link key={p.id} href={prospectModalHref(p.id,'radar')} scroll={false} className="card group block space-y-3 transition hover:border-lime/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime" aria-label={'Abrir detalhes de '+p.name}><div className="flex gap-2 justify-between"><div><h4 className="font-semibold">{p.name}</h4><p className="text-xs text-muted">{p.category??'Contabilidade'}</p></div><div className="text-right"><span className="text-lg font-semibold">{rank}</span><p className="text-[10px] text-muted">sinais site/conversão</p></div></div><div><p className="text-xs font-medium text-muted mb-1">Evidência para confirmar</p><ul className="list-disc pl-4 text-sm space-y-1">{evidence.slice(0,3).map(e=><li key={e}>{e}</li>)}</ul></div><div className="flex gap-2 flex-wrap">{p.email&&<span className="badge">E-mail cadastrado</span>}{p.phone&&<span className="badge">Telefone cadastrado</span>}{!!p.analysis?.site?.whatsappNumbers?.length&&<span className="badge">WhatsApp no site</span>}</div><p className="text-xs text-muted">Análise: {dateTimeBR(p.analyzed_at)}</p><span className="btn btn-sm btn-primary inline-flex items-center gap-2">Revisar diagnóstico e abordagem <ArrowRight className="h-4 w-4"/></span></Link>)}</div>}
 </section>
 <section className="card"><h3 className="font-semibold mb-1">Próximas ações para revisar</h3><p className="text-xs text-muted mb-3">Datas registradas manualmente; nenhum contato é enviado.</p>{unsafe?<p className="text-sm text-warn">Não foi possível confirmar as qualificações e bloqueios.</p>:!due.length?<p className="text-sm text-muted">Nenhuma ação vencida ou para hoje nos registros consultados.</p>:<ul className="divide-y divide-line">{due.slice(0,20).map(p=><li key={p.id} className="flex justify-between gap-3 py-2 text-sm"><Link className="underline" href={prospectModalHref(p.id,'radar')} scroll={false}>{p.name}</Link><span>{ACTION[qmap.get(p.id)!.next_action]} · {qmap.get(p.id)!.next_date?.split("-").reverse().join("/")}{qmap.get(p.id)!.interest==='not_now'?' · Confirmar se é oportuno retomar':''}</span></li>)}</ul>}</section>
 <section className="card"><div className="flex justify-between items-center gap-2"><h3 className="font-semibold mb-1">Pipeline de prospecção direta</h3><Link className="btn btn-sm" href="/prospeccao?tab=kanban">Abrir Kanban</Link></div><p className="text-xs text-muted mb-4">Somente empresas não inbound. Abra uma etapa para ver os registros; status é o já registrado no sistema.</p>{res.error?<p className="text-sm text-warn">Consulta indisponível.</p>:<div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">{sections.map(s=><Link key={s.status} href={'/prospeccao?tab=prospectos&grp=todos&status='+s.status+'&direct=1'} className="rounded-xl border border-line p-3 hover:bg-subtle"><s.icon className="h-4 w-4 text-muted"/><p className="mt-2 text-xl font-semibold">{rows.filter(p=>p.status===s.status).length}</p><p className="text-xs text-muted">{s.label}</p></Link>)}</div>}{limited&&<p className="mt-3 text-xs text-warn">Consulta limitada; números podem representar apenas parte da base.</p>}</section>
 <div className="grid gap-3 md:grid-cols-3">{[{label:'Abordagens',text:'Revise e personalize os rascunhos no detalhe de cada empresa.',href:'/prospeccao?tab=prospectos&grp=todos&direct=1'},{label:'Follow-ups',text:'Consulte a fila existente e revise os contatos pendentes.',href:'/prospeccao?tab=fila'},{label:'Resultados',text:'Acompanhe conversões e respostas.',href:'/prospeccao?tab=resultados'}].map(x=><Link key={x.label} href={x.href} className="card hover:border-fg"><h3 className="font-semibold">{x.label}</h3><p className="mt-1 text-sm text-muted">{x.text}</p></Link>)}</div>
 </div>;
}
