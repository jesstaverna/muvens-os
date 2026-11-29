import Link from 'next/link';
import {
  AlertCircle, ArrowRight, CalendarDays, ChevronDown, ClipboardList,
  Eye, HeartHandshake, Lightbulb, Megaphone, SlidersHorizontal,
  Sparkles, TrendingUp, UsersRound, Wallet,
} from 'lucide-react';
import { requireModule } from '@/lib/session';
import { Empty, Stat } from '@/components/ui';
import { ProgressBar, RevenueChart } from '@/components/Charts';
import { money, moneyCompact, pct, dateBR } from '@/lib/format';
import {
  elapsedFraction, goalProgress, monthRange, todayBR, TASK_STATUS, type Basis,
} from '@/lib/domain';
import { taskDisplayTitle } from '@/lib/projects/task-label';

export const metadata = { title: 'Visão da Muvens' };
export const dynamic = 'force-dynamic';
const MONTHS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const NETWORKS: Record<string,string> = {instagram:'Instagram',facebook:'Facebook',linkedin:'LinkedIn'};
type SP = { m?:string; from?:string; to?:string; client?:string };
type SocialPeriod = {platform:string;reach:number;impressions:number;engagements:number;link_clicks:number;source:string;metric_flags:Record<string,unknown>|null};
type SocialPost = {id:string;platform:string;post_title:string;post_url:string|null;published_on:string;reach:number;views:number;interactions:number};
type TaskRow = {id:string;task_number:number|null;title:string;status:string;project_id:string};
const isDate = (s?:string) => Boolean(s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s+'T00:00:00Z')));
const number = (v:unknown) => Number(v ?? 0).toLocaleString('pt-BR');
const first = <T,>(v:T|T[]|null|undefined):T|null => Array.isArray(v)?v[0]??null:v??null;

export default async function Dashboard({searchParams}:{searchParams:Promise<SP>}) {
  const {supabase,profile}=await requireModule('dashboard');
  const sp=await searchParams;
  const today=todayBR();
  const [ty,tm]=today.split('-').map(Number);
  let from:string,to:string,label:string;
  if(isDate(sp.from)&&isDate(sp.to)&&sp.from!<=sp.to!){
    from=sp.from!;to=sp.to!;label=dateBR(from)+' a '+dateBR(to);
  } else {
    const selected=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(sp.m??'');
    const y=selected?Number(selected[1]):ty;
    const mo=selected?Number(selected[2]):tm;
    ({from,to}=monthRange(y,mo));
    label=MONTHS[mo-1]+'/'+y;
  }
  const previousStart=Date.parse(from),previousEnd=Date.parse(to),day=86_400_000;
  const prevTo=new Date(previousStart-day).toISOString().slice(0,10);
  const prevFrom=new Date(previousStart-day-(previousEnd-previousStart)).toISOString().slice(0,10);
  const clientId=sp.client&&/^[0-9a-f-]{36}$/i.test(sp.client)?sp.client:null;
  const seeFinance=profile.role==='admin'||profile.role==='financeiro';
  const seeSales=profile.role==='admin'||profile.role==='comercial';
  const seeSocial=['admin','comercial','trafego'].includes(profile.role)&&!clientId;
  const canWriteTask=['admin','comercial','designer','trafego'].includes(profile.role);
  const socialMonth=from.slice(0,7);
  const [sy,sm]=socialMonth.split('-').map(Number);
  const {from:socialFrom,to:socialTo}=monthRange(sy,sm);

  const [
    result,previous,clients,series,goal,alerts,projectsActive,tasksLate,
    pendingRequests,recentTasks,projects,internalClient,
  ]=await Promise.all([
    supabase.rpc('dashboard_metrics',{p_from:from,p_to:to,p_client:clientId}),
    supabase.rpc('dashboard_metrics',{p_from:prevFrom,p_to:prevTo,p_client:clientId}),
    supabase.from('clients').select('id,name').order('name'),
    seeFinance?supabase.rpc('finance_monthly_series',{p_months:12}):Promise.resolve({data:null}),
    supabase.from('goals').select('basis,revenue_target').eq('period_type','mensal').eq('period_start',from.slice(0,8)+'01').maybeSingle(),
    supabase.from('notifications').select('id,severity,title,link').is('read_at',null).order('created_at',{ascending:false}).limit(3),
    (()=>{let q=supabase.from('projects').select('id',{count:'exact',head:true}).eq('status','em_andamento');if(clientId)q=q.eq('client_id',clientId);return q;})(),
    (()=>{let q=supabase.from('tasks').select('id,projects!inner(client_id)',{count:'exact',head:true}).lt('due_on',today).in('status',['solicitada','a_fazer','em_andamento','produzido','ajustes']);if(clientId)q=q.eq('projects.client_id',clientId);return q;})(),
    (()=>{let q=supabase.from('tasks').select('id,projects!inner(client_id)',{count:'exact',head:true}).eq('status','solicitada').eq('origin','cliente');if(clientId)q=q.eq('projects.client_id',clientId);return q;})(),
    supabase.from('tasks').select('id,task_number,title,status,project_id').neq('status','cancelada')
      .order('created_at',{ascending:false}).limit(5),
    supabase.from('projects').select('id,name,client_id,clients(name)').order('created_at',{ascending:false}).limit(250),
    seeSocial?supabase.from('clients').select('id').eq('name','MUVENS').maybeSingle():Promise.resolve({data:null,error:null}),
  ]);
  if(result.error||!result.data){
    return <Empty title="Os indicadores não carregaram" text="Os dados da agência não foram apagados. Atualize esta página ou confira a conexão com o banco." action={<Link href="/inicio" className="btn btn-primary">Voltar para Início</Link>} />;
  }
  const m=result.data as Record<string,number>;
  const pm=(previous.data??{}) as Record<string,number>;
  const n=(key:string)=>Number(m[key]??0);
  const change=(key:string)=>{
    const previous=Number(pm[key]??0);
    return previous>0?Math.round(((n(key)-previous)/previous)*100):null;
  };
  const isMonth=from.endsWith('-01')&&to.slice(0,7)===from.slice(0,7);
  const basis=(goal.data?.basis??'recebido') as Basis;
  const actual=basis==='contratado'?n('contracted'):basis==='emitido'?n('issued'):n('received');
  const target=goal.data&&isMonth?goalProgress({
    target:Number(goal.data.revenue_target),basis,actual,
    pendingReceivables:n('pending_in_period'),weightedPipeline:n('pipeline_weighted'),
    elapsedFraction:elapsedFraction(from,to,today),
  }):null;
  const chart=(series.data as {month:string;received:number;spent:number}[]|null)?.map(r=>({
    label:MONTHS[Number(r.month.slice(5,7))-1],a:Number(r.received),b:Number(r.spent),
  }))??[];
  const chartHasData=chart.some(c=>c.a!==0||c.b!==0);
  const [{data:socialMetrics,error:metricsError},{data:topPosts,error:postsError}]=internalClient.data?.id?await Promise.all([
    supabase.from('social_period_metrics').select('platform,reach,impressions,engagements,link_clicks,source,metric_flags')
      .eq('client_id',internalClient.data.id).eq('period_start',socialFrom).eq('period_end',socialTo),
    supabase.from('social_post_metrics').select('id,platform,post_title,post_url,published_on,reach,views,interactions')
      .eq('client_id',internalClient.data.id).gte('published_on',socialFrom).lte('published_on',socialTo)
      .order('interactions',{ascending:false}).limit(3),
  ]):[{data:null,error:null},{data:null,error:null}];
  const periods=(socialMetrics??[]) as SocialPeriod[];
  const posts=(topPosts??[]) as SocialPost[];
  const measured=(p:SocialPeriod,key:'reach'|'engagements'|'link_clicks')=>
    p.source==='manual'||p.metric_flags?.[key]===true;
  const socialTotal=(key:'reach'|'engagements'|'link_clicks')=>{
    const available=periods.filter(p=>measured(p,key));
    return available.length?number(available.reduce((sum,p)=>sum+Number(p[key]??0),0)):'—';
  };
  const projById=new Map((projects.data??[]).map(p=>[p.id,p]));
  const taskRows=(recentTasks.data??[]) as TaskRow[];
  const taskName=(task:TaskRow)=>{
    const p=projById.get(task.project_id);
    return taskDisplayTitle(task.task_number,first(p?.clients)?.name??(p?.name==='MUVENS'?'MUVENS':null),task.title);
  };
  const pendingCount=pendingRequests.error?null:(pendingRequests.count??0);
  const lateCount=tasksLate.error?null:(tasksLate.count??0);
  const activeProjects=projectsActive.error?null:(projectsActive.count??0);
  const firstName=profile.full_name?.trim().split(/\s+/)[0]??'';
  const cards=[
    ...(seeFinance?[
      {label:'Recebido no período',value:money(n('received')),detail:'O que entrou no caixa',href:'/financeiro'},
      {label:'Receita recorrente',value:money(n('mrr')),detail:'Serviços mensais ativos',href:'/financeiro'},
    ]:[]),
    ...(seeSales?[{label:'Novos leads',value:number(n('leads_received')),detail:'Oportunidades recebidas',href:'/crm'}]:[]),
    {label:'Projetos em andamento',value:activeProjects===null?'—':number(activeProjects),detail:'Trabalhos em produção',href:'/projetos?view=projetos'},
  ];

  return <div className="space-y-7 pb-10">
    <header className="relative overflow-hidden rounded-[26px] bg-[#0E100C] px-6 py-7 text-white sm:px-9 sm:py-9">
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-[#DCEA1E]/10 blur-3xl" />
      <div className="relative flex flex-wrap items-center justify-between gap-5">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.14em] text-[#DCEA1E]">
            <Sparkles className="h-3.5 w-3.5" /> Visão geral
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-[36px]">
            {firstName?'Oi, '+firstName+'. Como está a Muvens?':'Como está a Muvens?'}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/65">
            Aqui está o que vale acompanhar: resultados, trabalhos em andamento e o desempenho das redes.
          </p>
          <p className="mt-4 flex items-center gap-2 text-xs text-white/55">
            <CalendarDays className="h-4 w-4" /> {label}{clientId?' · cliente selecionado':''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canWriteTask&&<Link href="/projetos/tarefas/nova" className="rounded-xl bg-[#DCEA1E] px-4 py-2.5 text-sm font-semibold text-[#11130D]">+ Nova tarefa</Link>}
          <Link href="/inicio" className="rounded-xl border border-white/25 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10">
            Meu início
          </Link>
        </div>
      </div>
    </header>

    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3.5">
      <form method="get" className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-xs font-medium text-muted">
          Mês
          <input type="month" name="m" defaultValue={from.slice(0,7)} className="input !w-auto !py-2" />
        </label>
        <button className="btn btn-dark !py-2" type="submit">Ver mês</button>
      </form>
      <details className="group relative">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold text-muted hover:bg-subtle">
          <SlidersHorizontal className="h-4 w-4" /> Filtros adicionais
          {(sp.from||sp.to||sp.client)&&<span className="h-1.5 w-1.5 rounded-full bg-[#B7CF0D]" />}
          <ChevronDown className="h-3.5 w-3.5" />
        </summary>
        <form method="get" className="absolute left-0 z-30 mt-2 w-[min(310px,80vw)] space-y-3 rounded-xl border border-line bg-surface p-4 shadow-xl">
          <p className="text-xs leading-5 text-muted">Escolha um intervalo ou um cliente. Se não informar datas, vale o mês escolhido.</p>
          <input type="hidden" name="m" value={from.slice(0,7)} />
          <label className="block text-xs font-medium">De<input type="date" name="from" defaultValue={sp.from} className="input mt-1" /></label>
          <label className="block text-xs font-medium">Até<input type="date" name="to" defaultValue={sp.to} className="input mt-1" /></label>
          <label className="block text-xs font-medium">Cliente
            <select name="client" defaultValue={clientId??''} className="input mt-1">
              <option value="">Toda a agência</option>
              {clients.data?.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <button className="btn btn-dark w-full" type="submit">Aplicar filtros</button>
          <Link href="/dashboard" className="block py-1 text-center text-xs font-medium text-muted underline">Limpar filtros</Link>
        </form>
      </details>
      {(sp.from||sp.to||sp.client||sp.m)&&<Link href="/dashboard" className="text-xs font-medium text-muted underline">Restaurar padrão</Link>}
      {seeFinance&&<Link href="/metas" className="ml-auto text-xs font-medium text-muted hover:text-fg">Minhas metas <ArrowRight className="ml-1 inline h-3.5 w-3.5" /></Link>}
    </div>

    <section aria-label="Principais indicadores">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">O essencial deste período</h2>
        <span className="text-xs text-muted">{cards.length} indicadores principais</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(card=><Link href={card.href} key={card.label}
          className="group rounded-2xl border border-line bg-surface p-5 transition hover:border-fg/20 hover:shadow-sm">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted">
            {card.label}<ArrowRight className="h-3.5 w-3.5 opacity-50 group-hover:opacity-100" />
          </div>
          <div className="mt-3 text-[27px] font-semibold leading-none tracking-tight tabular-nums">{card.value}</div>
          <div className="mt-2 text-xs text-muted">{card.detail}</div>
        </Link>)}
      </div>
    </section>

    <div className="grid items-start gap-5 lg:grid-cols-[.95fr_1.05fr]">
      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">O que merece atenção</h2>
          <Lightbulb className="h-5 w-5 text-muted" />
        </div>
        {lateCount===null||pendingCount===null?(
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm leading-6 text-muted">
            Não conseguimos conferir todos os prazos e pedidos agora. Abra o quadro de tarefas para consultar a operação.
          </div>
        ):lateCount===0&&pendingCount===0?(
          <div className="rounded-xl bg-subtle/50 p-4">
            <p className="font-medium">Tudo em dia por aqui.</p>
            <p className="mt-1 text-sm leading-6 text-muted">Nenhuma tarefa atrasada ou solicitação de cliente aguardando triagem nos registros disponíveis.</p>
          </div>
        ):<div className="space-y-2">
          {lateCount>0&&<Link href="/projetos?view=lista" className="flex items-start gap-3 rounded-xl border border-line p-3 transition hover:bg-subtle">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" /><div><p className="text-sm font-semibold">{lateCount} {lateCount===1?'tarefa atrasada':'tarefas atrasadas'}</p><p className="mt-1 text-xs text-muted">Veja os prazos que precisam ser reorganizados.</p></div><ArrowRight className="ml-auto h-4 w-4 shrink-0 text-muted" />
          </Link>}
          {pendingCount>0&&<Link href="/projetos?view=kanban" className="flex items-start gap-3 rounded-xl border border-line p-3 transition hover:bg-subtle">
            <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-muted" /><div><p className="text-sm font-semibold">{pendingCount} {pendingCount===1?'pedido de cliente':'pedidos de clientes'} para analisar</p><p className="mt-1 text-xs text-muted">Solicitações novas na primeira coluna do quadro.</p></div><ArrowRight className="ml-auto h-4 w-4 shrink-0 text-muted" />
          </Link>}
        </div>}
        {Boolean(alerts.data?.length)&&<div className="mt-4 border-t border-line pt-3">
          {alerts.data?.map(a=><Link href={a.link??'/inicio'} key={a.id} className="block rounded-lg px-2 py-2 text-xs hover:bg-subtle">
            <span className={a.severity==='critical'?'font-semibold text-danger':'font-medium text-warn'}>{a.severity==='critical'?'Importante: ':'Atenção: '}</span>{a.title}
          </Link>)}
        </div>}
        <Link href="/projetos" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold underline">
          Abrir quadro de tarefas <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Últimas tarefas</h2>
          <ClipboardList className="h-5 w-5 text-muted" />
        </div>
        {recentTasks.error?<p role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-muted">Não foi possível carregar as tarefas agora. Consulte o quadro para tentar novamente.</p>:taskRows.length?<div className="divide-y divide-line">{taskRows.map(t=><Link key={t.id} href={'/projetos/tarefas/'+t.id} className="block py-2.5 first:pt-0 last:pb-0">
          <div className="text-[13px] font-semibold leading-5 hover:underline">{taskName(t)}</div>
          <p className="mt-1 text-[11px] text-muted">{TASK_STATUS[t.status]?.label??t.status}</p>
        </Link>)}</div>:<p className="rounded-xl bg-subtle/40 p-4 text-sm leading-6 text-muted">
          Nenhuma tarefa encontrada na consulta atual. Você pode criar uma nova demanda no quadro.
        </p>}
      </section>
    </div>

    {seeSocial&&<section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">REDES SOCIAIS · MUVENS</div>
          <h2 className="mt-1 text-lg font-semibold">Como estão os conteúdos?</h2>
          <p className="mt-1 text-xs text-muted">Indicadores de {socialMonth.slice(5,7)}/{socialMonth.slice(0,4)} · Instagram, Facebook e LinkedIn</p>
        </div>
        <Link href="/social-insights" className="inline-flex items-center gap-1.5 text-xs font-semibold underline">
          Ver desempenho <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      {metricsError||postsError?<p role="alert" className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
        Não foi possível consultar as métricas das redes neste momento.
      </p>:null}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ['Alcance registrado',socialTotal('reach'),'Soma das redes que fornecem alcance'],
          ['Interações',socialTotal('engagements'),'Curtidas e outras interações registradas'],
          ['Cliques',socialTotal('link_clicks'),'Visitas geradas pelos links'],
        ].map(([title,value,hint])=><div key={title} className="rounded-xl border border-line bg-subtle/30 p-4">
          <p className="text-xs text-muted">{title}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
          <p className="mt-1 text-[11px] leading-5 text-muted">{hint}</p>
        </div>)}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div>
          <h3 className="mb-3 text-sm font-semibold">Por rede</h3>
          {periods.length?<div className="space-y-2">
            {periods.map(p=><div key={p.platform} className="flex items-center justify-between rounded-xl border border-line p-3">
              <div><p className="text-sm font-medium">{NETWORKS[p.platform]??p.platform}</p><p className="text-[11px] text-muted">{measured(p,'engagements')?number(p.engagements)+' interações':'Interações não disponíveis'}</p></div>
              <div className="text-right"><p className="text-sm font-semibold">{measured(p,'reach')?number(p.reach):'—'}</p><p className="text-[11px] text-muted">{measured(p,'reach')?'alcance':p.platform==='linkedin'?'Impressões: '+number(p.impressions):'alcance indisponível'}</p></div>
            </div>)}
          </div>:<div className="rounded-xl border border-dashed border-line p-4 text-sm leading-6 text-muted">
            Ainda não há resultados para este mês. Conecte as contas ou registre as métricas quando estiverem disponíveis.
          </div>}
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">Posts que mais geraram interação</h3>
          {posts.length?<ol className="space-y-2">{posts.map((p,i)=><li key={p.id} className="flex items-start gap-3 rounded-xl border border-line p-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#DCEA1E]/20 text-xs font-semibold">{i+1}</span>
            <div className="min-w-0 flex-1"><p className="text-[13px] font-semibold">{p.post_url?<a href={p.post_url} target="_blank" rel="noopener noreferrer" className="hover:underline">{p.post_title}</a>:p.post_title}</p>
              <p className="mt-1 text-[11px] text-muted">{NETWORKS[p.platform]??p.platform} · {number(p.interactions)} interações · {dateBR(p.published_on)}</p></div>
          </li>)}</ol>:<p className="rounded-xl border border-dashed border-line p-4 text-sm leading-6 text-muted">
            Os posts de destaque aparecem aqui quando as métricas são registradas.
          </p>}
        </div>
      </div>
      <p className="mt-4 text-[11px] leading-5 text-muted">
        Os números vêm dos relatórios cadastrados ou APIs autorizadas. Alcance, visualizações e impressões não são equivalentes; redes diferentes podem ter métricas indisponíveis.
      </p>
    </section>}

    {seeFinance&&<section aria-labelledby="monthly-results" className="grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
      <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 id="monthly-results" className="mb-4 text-base font-semibold">Entradas e saídas</h2>
        {chartHasData?<RevenueChart data={chart}/>:<div className="flex min-h-[185px] items-center justify-center rounded-xl border border-dashed border-line px-6 text-center">
          <p className="max-w-sm text-sm leading-6 text-muted">O gráfico será preenchido conforme você registrar recebimentos e despesas.</p>
        </div>}
      </div>
      <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="mb-2 flex items-center justify-between"><h2 className="text-base font-semibold">Meta de faturamento</h2><TrendingUp className="h-4 w-4 text-muted" /></div>
        {target&&goal.data?<div className="space-y-3">
          <p className="text-[28px] font-semibold tabular-nums">{pct(target.percent)}</p>
          <ProgressBar value={target.percent} tone={target.atRisk?'danger':'lime'} />
          <p className="text-sm text-muted">{money(actual)} de {money(goal.data.revenue_target)} ({basis})</p>
          <p className="text-xs text-muted">Faltam {money(target.remaining)} para chegar à meta.</p>
          {target.atRisk&&<p className="rounded-xl bg-amber-500/10 p-3 text-xs text-warn">O resultado atual está abaixo do ritmo previsto. Revise oportunidades e próximos recebimentos.</p>}
        </div>:<div className="rounded-xl bg-subtle/40 p-4 text-sm leading-6 text-muted">
          {isMonth?'Ainda não há uma meta cadastrada para este mês.':'A meta aparece quando você seleciona um mês completo.'}
          <Link href="/metas" className="mt-2 block font-semibold underline">Definir meta</Link>
        </div>}
      </div>
    </section>}

    <details className="group rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Ver todos os indicadores</h2>
          <p className="mt-1 text-xs text-muted">Informações financeiras e comerciais completas, disponíveis quando você precisar.</p>
        </div>
        <ChevronDown className="h-5 w-5 text-muted transition group-open:rotate-180" />
      </summary>
      <div className="mt-5 space-y-5 border-t border-line pt-5">
        {seeFinance&&<section>
          <h3 className="mb-3 text-sm font-semibold">Financeiro</h3>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Contratado" value={money(n('contracted'))} delta={{pct:change('contracted')}} hint={number(n('contracts_closed'))+' propostas aceitas'} />
            <Stat label="Emitido" value={money(n('issued'))} delta={{pct:change('issued')}} hint="Cobranças registradas" />
            <Stat label="Recebido" value={money(n('received'))} delta={{pct:change('received')}} />
            <Stat label="Recorrência mensal" value={money(n('mrr'))} />
            <Stat label="Contas a receber" value={money(n('receivable_open'))} hint={n('receivable_overdue_count')?'Há valores vencidos':'Nenhuma conta vencida'} href="/financeiro?tab=receber" />
            <Stat label="Despesas fixas" value={money(n('expenses_fixed'))} />
            <Stat label="Despesas variáveis" value={money(n('expenses_variable'))} />
            <Stat label="Resultado operacional" value={money(n('received')-n('expenses_paid'))} tone={n('received')-n('expenses_paid')<0?'danger':undefined} hint="Recebido menos despesas pagas" />
          </div>
        </section>}
        {seeSales&&<section>
          <h3 className="mb-3 text-sm font-semibold">Comercial</h3>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Clientes ativos" value={n('active_clients')} href="/clientes" />
            <Stat label="Leads recebidos" value={n('leads_received')} delta={{pct:change('leads_received')}} href="/crm" />
            <Stat label="Propostas enviadas" value={n('proposals_sent')} delta={{pct:change('proposals_sent')}} href="/propostas" />
            <Stat label="Negociações abertas" value={n('negotiations_open')} hint={money(n('negotiations_value'))+' em potencial'} href="/crm" />
            <Stat label="Contratos fechados" value={n('contracts_closed')} />
            <Stat label="Potencial do pipeline" value={moneyCompact(n('pipeline_weighted'))} />
          </div>
        </section>}
        {!seeFinance&&!seeSales&&<p className="text-sm text-muted">A área detalhada é liberada conforme as permissões da equipe.</p>}
      </div>
    </details>

    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
      <span>Um resumo com dados reais da Muvens, sem indicadores simulados.</span>
      <Link href="/inicio" className="inline-flex items-center gap-1.5 font-semibold hover:text-fg">
        Ir para o Início <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  </div>;
}
