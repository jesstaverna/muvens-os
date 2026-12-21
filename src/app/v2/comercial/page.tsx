import Link from 'next/link';
import { ArrowLeft, ArrowRight, CalendarClock, CircleAlert, Plus, Search, UserRound, UsersRound } from 'lucide-react';
import { requireModule } from '@/lib/session';
import { canAccess } from '@/lib/permissions';
import { dateBR, relativeDays } from '@/lib/format';
import { leadModalHref, PAID_LEAD_SOURCES } from '@/lib/leads/modal-navigation';
import { StageTag } from '@/app/(app)/crm/StageTag';
import { V2Shell } from '../V2Shell';

export const metadata={title:'Comercial — Muvens OS 2.0'};
export const dynamic='force-dynamic';
const SIZE=25;
const META=['Meta Ads','Facebook Ads','Instagram Ads'];
type Filters={scope?:string;q?:string;channel?:string;stage?:string;page?:string};

export default async function ComercialV2({searchParams}:{searchParams:Promise<Filters>}){
  const {supabase,profile}=await requireModule('crm');
  const sp=await searchParams;
  const scope=sp.scope==='all'?'all':'paid';
  // Remove caracteres de sintaxe PostgREST antes de compor o filtro textual.
  const q=(sp.q??'').replace(/[^\p{L}\p{N}\s@._+\-]/gu,' ').trim().slice(0,80);
  const channel=sp.channel==='google'||sp.channel==='meta'?sp.channel:'';
  const requestedPage=Number(sp.page);
  const page=Number.isSafeInteger(requestedPage)&&requestedPage>0?Math.min(requestedPage,10000):1;
  const {data:stages,error:stageError}=await supabase.from('pipeline_stages').select('id,name,kind,active').order('position');
  const stage=stages?.some(s=>s.id===sp.stage)?sp.stage!:'';
  function href(o:Partial<Filters>={}){
    const filters={scope,q,channel,stage,page:String(page),...o};
    const qs=new URLSearchParams();
    if(filters.scope==='all')qs.set('scope','all');
    if(filters.q)qs.set('q',filters.q);
    if(filters.channel)qs.set('channel',filters.channel);
    if(filters.stage)qs.set('stage',filters.stage);
    if(filters.page&&filters.page!=='1')qs.set('page',filters.page);
    return '/v2/comercial'+(qs.size?'?'+qs.toString():'');
  }
  let leadsQuery=supabase.from('leads').select('id,name,company,source,service_interest,stage_id,created_at,last_contact_at,next_action,next_action_at,pipeline_stages(name,kind)',{count:'exact'}).order('created_at',{ascending:false}).order('id',{ascending:false});
  if(scope==='paid')leadsQuery=leadsQuery.in('source',[...PAID_LEAD_SOURCES]);
  if(channel==='google')leadsQuery=leadsQuery.eq('source','Google Ads');
  if(channel==='meta')leadsQuery=leadsQuery.in('source',META);
  if(stage)leadsQuery=leadsQuery.eq('stage_id',stage);
  if(q)leadsQuery=leadsQuery.or('name.ilike.%'+q+'%,company.ilike.%'+q+'%,email.ilike.%'+q+'%');
  const countScope=async (source?:string[],kind?:string)=>{
    let query=supabase.from('leads').select('id',{count:'exact',head:true});
    if(scope==='paid')query=query.in('source',[...PAID_LEAD_SOURCES]);
    if(source)query=query.in('source',source);
    if(kind){
      if(stageError||!stages)return null;
      const ids=stages.filter(s=>s.kind===kind).map(s=>s.id);
      if(!ids.length)return 0;
      query=query.in('stage_id',ids);
    }
    const {count,error}=await query;
    return error?null:count;
  };
  const [list,total,first,second,open]=await Promise.all([
    leadsQuery.range((page-1)*SIZE,page*SIZE-1),
    countScope(),
    scope==='paid'?countScope(['Google Ads']):countScope(undefined,'won'),
    scope==='paid'?countScope(META):countScope(undefined,'lost'),
    countScope(undefined,'open'),
  ]);
  const stats=[
    {label:scope==='paid'?'Leads de anúncios':'Todos os leads',value:total},
    {label:scope==='paid'?'Google Ads':'Ganhos',value:first},
    {label:scope==='paid'?'Meta Ads':'Perdidos',value:second},
    {label:'Em aberto',value:open},
  ];
  const rows=list.data??[];
  const pages=list.count===null?null:Math.max(1,Math.ceil(list.count/SIZE));
  const now=new Date();
  const num=(v:number|null)=>v===null?'—':v.toLocaleString('pt-BR');
  return <V2Shell profile={profile} active="commercial">
    <header className="mb-7 flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-[30px] font-semibold tracking-[-.045em] sm:text-[36px]">Comercial</h1><p className="mt-1 text-sm text-muted">Leads, oportunidades e próximos contatos.</p></div>
      <div className="flex flex-wrap gap-2">
        {canAccess(profile.role,'propostas')&&<Link href="/propostas" className="btn btn-sm">Propostas <ArrowRight size={14}/></Link>}
        <Link href={'/crm?view=kanban'+(scope==='paid'?'&scope=paid':'')} className="btn btn-sm">Kanban completo <ArrowRight size={14}/></Link>
        <Link href="/crm/novo" className="btn btn-primary btn-sm"><Plus size={16}/> Novo lead</Link>
      </div>
    </header>
    <nav aria-label="Visão comercial" className="mb-4 inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-line bg-surface p-1">
      <Link href={href({scope:'paid',q:'',channel:'',stage:'',page:'1'})} aria-current={scope==='paid'?'page':undefined} className={'rounded-lg px-4 py-2 text-sm font-medium '+(scope==='paid'?'bg-lime text-black':'text-muted hover:bg-subtle')}>Anúncios</Link>
      <Link href={href({scope:'all',q:'',channel:'',stage:'',page:'1'})} aria-current={scope==='all'?'page':undefined} className={'rounded-lg px-4 py-2 text-sm font-medium '+(scope==='all'?'bg-lime text-black':'text-muted hover:bg-subtle')}>Histórico completo</Link>
    </nav>
    <section aria-label="Indicadores comerciais" className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
      {stats.map(s=><div key={s.label} className="rounded-xl border border-line bg-surface p-4 sm:p-5"><p className="text-xs font-medium text-muted">{s.label}</p><p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{num(s.value)}</p></div>)}
    </section>
    <section className="rounded-xl border border-line bg-surface">
      <div className="border-b border-line p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold tracking-tight">{scope==='paid'?'Leads de tráfego pago':'Todos os contatos'}</h2>
          <span className="text-xs text-muted">{list.error?'Consulta indisponível':list.count===null?'Quantidade indisponível':num(list.count)+' encontrado(s)'}</span></div>
        <form method="get" action="/v2/comercial" className="flex flex-wrap items-end gap-2">
          {scope==='all'&&<input type="hidden" name="scope" value="all"/>}
          <label className="min-w-0 flex-[2_1_220px]"><span className="mb-1 block text-xs text-muted">Buscar</span><span className="flex items-center gap-2 rounded-lg border border-line bg-bg px-3"><Search className="shrink-0 text-muted" size={16}/><input className="w-full min-w-0 bg-transparent py-2 text-sm outline-none" name="q" defaultValue={q} maxLength={80} placeholder="Nome, empresa ou e-mail"/></span></label>
          <label className="min-w-0 flex-[1_1_135px]"><span className="mb-1 block text-xs text-muted">Canal</span><select name="channel" defaultValue={channel} className="input !py-2"><option value="">Todos</option><option value="google">Google Ads</option><option value="meta">Meta Ads</option></select></label>
          <label className="min-w-0 flex-[1_1_160px]"><span className="mb-1 block text-xs text-muted">Etapa</span><select name="stage" defaultValue={stage} className="input !py-2" disabled={!!stageError}><option value="">Todas</option>{stages?.map(s=><option key={s.id} value={s.id}>{s.name}{!s.active?' (inativa)':''}</option>)}</select></label>
          <button type="submit" className="btn btn-primary btn-sm !py-2">Filtrar</button>
          {(q||channel||stage)&&<Link href={href({q:'',channel:'',stage:'',page:'1'})} className="btn btn-sm !py-2">Limpar</Link>}
        </form>
      </div>
      {list.error?<div className="p-6 text-sm text-danger">Não foi possível consultar os leads. Tente atualizar a página.</div>:rows.length===0?<div className="flex flex-col items-center gap-2 px-5 py-12 text-center"><UsersRound size={28} strokeWidth={1.4} className="text-muted"/><h3 className="font-semibold">Nenhum lead encontrado</h3><p className="text-sm text-muted">{q||channel||stage?'Limpe os filtros para verificar outros contatos.':page>1?'Volte à primeira página.':scope==='paid'?'Os contatos recebidos pelos anúncios aparecem aqui.':'Nenhum contato disponível.'}</p>{page>1&&<Link href={href({page:'1'})} className="btn btn-sm">Primeira página</Link>}</div>:
        <div className="divide-y divide-line">
          <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,.9fr)_minmax(0,1fr)_minmax(0,1fr)_24px] gap-3 px-5 py-3 text-xs font-medium text-muted md:grid"><span>Contato</span><span>Origem</span><span>Etapa</span><span>Próxima ação</span><span/></div>
          {rows.map(lead=>{
            const st=Array.isArray(lead.pipeline_stages)?lead.pipeline_stages[0]:lead.pipeline_stages;
            const overdue=st?.kind==='open'&&lead.next_action_at&&Date.parse(lead.next_action_at)<now.getTime();
            const elapsed=relativeDays(lead.last_contact_at??lead.created_at,now);
            const noRecentContact=st?.kind==='open'&&elapsed!==null&&elapsed>=3;
            return <Link key={lead.id} href={leadModalHref(lead.id,{from:'lista',scope,q})} className="grid gap-3 px-4 py-4 hover:bg-subtle/50 sm:px-5 md:grid-cols-[minmax(0,1.5fr)_minmax(0,.9fr)_minmax(0,1fr)_minmax(0,1fr)_24px] md:items-center">
              <div className="flex min-w-0 items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-subtle text-muted"><UserRound size={16}/></span><div className="min-w-0"><p className="truncate font-medium">{lead.name}</p>{lead.company&&<p className="truncate text-xs text-muted">{lead.company}</p>}{lead.service_interest&&<p className="truncate text-xs text-muted">{lead.service_interest}</p>}</div></div>
              <div className="text-xs"><span className="font-medium text-fg">{lead.source||'Não informado'}</span><p className="mt-1 text-muted">{dateBR(lead.created_at)}</p></div>
              <div><StageTag name={st?.name??'Sem etapa'} kind={st?.kind}/></div>
              <div className="min-w-0 text-xs">{overdue?<p className="flex items-center gap-1 font-medium text-danger"><CircleAlert size={13}/> Ação vencida</p>:noRecentContact?<p className="flex items-center gap-1 text-warn"><CalendarClock size={13}/> Sem contato recente</p>:null}<p className="mt-1 truncate">{lead.next_action||'Sem próxima ação'}</p>{lead.next_action_at&&<p className="mt-1 text-muted">{dateBR(lead.next_action_at)}</p>}</div>
              <ArrowRight size={16} className="hidden text-muted md:block"/>
            </Link>;
          })}
        </div>}
      {pages!==null&&pages>1&&<div className="flex items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-muted">
        {page>1?<Link href={href({page:String(page-1)})} className="btn btn-sm"><ArrowLeft size={14}/> Anterior</Link>:<span/>}
        <span>Página {page} de {pages}</span>
        {page<pages?<Link href={href({page:String(page+1)})} className="btn btn-sm">Próxima <ArrowRight size={14}/></Link>:<span/>}
      </div>}
    </section>
    <p className="mt-4 text-xs text-muted">As fichas, o cadastro e o Kanban usam as funcionalidades existentes. O histórico não é excluído.</p>
  </V2Shell>;
}
