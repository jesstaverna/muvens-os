import Link from 'next/link';
import {prospectModalHref} from '@/lib/prospecting/modal-navigation';
import { ArrowRight, SlidersHorizontal } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isSuppressed,siteEvidence,type RadarRow,type Suppression } from '@/lib/prospecting/consultative';
import {highScore,MIN_VISIBLE_PROSPECT_SCORE} from '@/lib/prospecting/high-score';
import { dateTimeBR } from '@/lib/format';
import { ACTION, type Qualification } from '@/lib/prospecting/qualification';
import {todayBR,PROSPECT_STATUS} from '@/lib/domain';
import {PriorityNiches} from './PriorityNiches';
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
 <section className="space-y-3" aria-label="Oportunidades com nota acima de 60">
   <div className="flex flex-wrap items-center justify-between gap-3">
     <div>
       <h3 className="text-base font-semibold">Prioridades para revisar</h3>
       <p className="mt-1 text-xs text-muted">
         {unsafe?'Seleção indisponível':`${visible.length} oportunidade(s) elegível(is) com nota acima de 60 · até 5 destaques`}
       </p>
     </div>
     <Link href="/prospeccao?tab=prospectos&grp=todos&direct=1"
       className="text-xs font-semibold text-lime hover:underline">
       Ver todos os qualificados <ArrowRight className="inline h-3.5 w-3.5" aria-hidden/>
     </Link>
   </div>
   {unsafe?<p role="alert" className="card text-sm text-warn">
     Não foi possível confirmar as empresas ou as restrições de contato. A seleção está indisponível.
   </p>:shortlist.length===0?<div className="card space-y-2 text-sm text-muted">
     <p>Nenhuma oportunidade com nota acima de 60 atende aos filtros ou às condições de revisão.</p>
     <Link className="font-semibold text-fg underline" href="/prospeccao?tab=prospectos&grp=todos">
       Ver lista de prospectos com nota qualificada
     </Link>
   </div>:<div className="grid gap-3 lg:grid-cols-2">{shortlist.map(({p,evidence})=>
     <Link key={p.id} href={prospectModalHref(p.id,'radar')} scroll={false}
       aria-label={'Abrir diagnóstico de '+p.name+', nota '+p.score+' de 100'}
       className="card group block space-y-3 transition hover:border-lime/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime">
       <div className="flex items-start justify-between gap-3">
         <div className="min-w-0 flex-1">
           <h4 className="text-[15px] font-semibold leading-snug group-hover:text-lime">{p.name}</h4>
           <p className="mt-1 text-xs text-muted">
             {p.category??'Segmento não identificado'} · {campaign(p)?.city??'Cidade a confirmar'}
           </p>
         </div>
         <div className="shrink-0 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-center">
           <span className="block text-xl font-bold leading-none tabular-nums text-ok">{p.score}</span>
           <span className="text-[10px] text-ok">de 100</span>
         </div>
       </div>
       <div className="flex flex-wrap gap-1.5">
         <span className={'badge '+(PROSPECT_STATUS[p.status]?.tone??'')}>{PROSPECT_STATUS[p.status]?.label??p.status}</span>
         {p.email&&<span className="badge">E-mail cadastrado</span>}
         {p.phone&&<span className="badge">Telefone cadastrado</span>}
         {!!p.analysis?.site?.whatsappNumbers?.length&&<span className="badge">WhatsApp no site</span>}
       </div>
       <div className="rounded-lg bg-subtle/50 px-3 py-2.5">
         <p className="text-xs font-semibold text-muted">Sinais a verificar</p>
         {evidence.length?<ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-5 text-fg">
           {evidence.slice(0,2).map(e=><li key={e}>{e}</li>)}
         </ul>:<p className="mt-1 text-xs leading-5 text-muted">
           Nenhum problema técnico específico confirmado; revise o diagnóstico antes do contato.
         </p>}
       </div>
       <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
         <span className="text-xs text-muted">Análise: {dateTimeBR(p.analyzed_at)}</span>
         <span className="inline-flex items-center gap-1 text-xs font-semibold text-lime">
           Abrir diagnóstico <ArrowRight className="h-3.5 w-3.5" aria-hidden/>
         </span>
       </div>
     </Link>)}</div>}
 </section>
 <PriorityNiches city={city||undefined}/>
 <section className="card"><h3 className="font-semibold mb-1">Próximas ações para revisar</h3><p className="text-xs text-muted mb-3">Datas registradas manualmente; nenhum contato é enviado.</p>{unsafe?<p className="text-sm text-warn">Não foi possível confirmar as qualificações e bloqueios.</p>:!due.length?<p className="text-sm text-muted">Nenhuma ação vencida ou para hoje nos registros consultados.</p>:<ul className="divide-y divide-line">{due.slice(0,20).map(p=><li key={p.id} className="flex justify-between gap-3 py-2 text-sm"><Link className="underline" href={prospectModalHref(p.id,'radar')} scroll={false}>{p.name}</Link><span>{ACTION[qmap.get(p.id)!.next_action]} · {qmap.get(p.id)!.next_date?.split("-").reverse().join("/")}{qmap.get(p.id)!.interest==='not_now'?' · Confirmar se é oportuno retomar':''}</span></li>)}</ul>}</section>
 <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
   <span>O Kanban reúne todas as empresas com nota acima de 60, inclusive as já contatadas.</span>
   <Link href="/prospeccao?tab=kanban" className="font-semibold text-lime hover:underline">
     Abrir Kanban <ArrowRight className="inline h-3.5 w-3.5" aria-hidden/>
   </Link>
 </div>
 </div>;
}
