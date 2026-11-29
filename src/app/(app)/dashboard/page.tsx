import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight, CalendarDays, ChartNoAxesCombined, CheckCircle2,
  CircleAlert, ClipboardList, Clock3, FolderKanban, Instagram,
  Lightbulb, Plus, TrendingUp, UsersRound, Wallet,
} from 'lucide-react';
import { requireModule } from '@/lib/session';
import { dateBR, money } from '@/lib/format';
import { goalProgress, elapsedFraction, monthRange, TASK_STATUS, todayBR, type Basis } from '@/lib/domain';
import { taskDisplayTitle } from '@/lib/projects/task-label';
import {
  ChannelBars, GoalRing, MonthlyTrend, ProductionFlow,
  type ProductionSegment, type MonthlyTrendPoint,
} from '@/components/DashboardVisuals';

export const metadata = { title: 'Dashboard | MUVENS OS' };
export const dynamic = 'force-dynamic';

const MONTHS = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const SHORT_MONTHS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const NETWORKS: Record<string,string> = { instagram:'Instagram',facebook:'Facebook',linkedin:'LinkedIn' };
const formatNumber = (v:unknown)=>Number(v??0).toLocaleString('pt-BR');
const one = <T,>(value:T|T[]|null|undefined):T|null => Array.isArray(value)?(value[0]??null):(value??null);

type SP = {m?:string;from?:string;to?:string;client?:string};
type Task = {id:string;task_number:number|null;title:string;status:string;priority:string;due_on:string|null;project_id:string};
type SocialPeriod = {platform:string;reach:number;impressions:number;engagements:number;link_clicks:number;source:string;metric_flags:Record<string,unknown>|null};
type SocialPost = {id:string;post_title:string;platform:string;post_url:string|null;published_on:string;reach:number;views:number;interactions:number};
type KPI = {title:string;value:string;description:string;href:string;Icon:LucideIcon;highlight?:boolean};

function SectionHeading({id,number,title,description,href,linkLabel}:{
  id:string;number:string;title:string;description?:string;href?:string;linkLabel?:string;
}) {
  return <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
    <div className="flex min-w-0 items-start gap-3">
      <span aria-hidden className="mt-0.5 text-xs font-semibold tabular-nums text-muted/70">{number}</span>
      <div>
        <h2 id={id} className="text-lg font-semibold tracking-tight">{title}</h2>
        {description&&<p className="mt-1 max-w-xl text-xs leading-5 text-muted">{description}</p>}
      </div>
    </div>
    {href&&<Link href={href} className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-fg">
      {linkLabel??'Ver detalhes'} <ArrowRight className="h-3.5 w-3.5"/>
    </Link>}
  </div>;
}

export default async function Dashboard({searchParams}:{searchParams:Promise<SP>}) {
  const {supabase,profile}=await requireModule('dashboard');
  const sp=await searchParams;
  const today=todayBR();
  const [year,month]=today.slice(0,7).split('-').map(Number);
  const selected=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(sp.m??'');
  const selectedYear=selected?Number(selected[1]):year;
  const selectedMonth=selected?Number(selected[2]):month;
  const {from:monthFrom,to:monthTo}=monthRange(selectedYear,selectedMonth);
  // Mantém compatibilidade com links de relatórios anteriores; a interface padrão mostra apenas o mês.
  const dateOK=(v?:string)=>Boolean(v&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T00:00:00Z')));
  const from=dateOK(sp.from)&&dateOK(sp.to)&&sp.from!<=sp.to!?sp.from!:monthFrom;
  const to=dateOK(sp.from)&&dateOK(sp.to)&&sp.from!<=sp.to!?sp.to!:monthTo;
  const clientId=sp.client&&/^[a-f0-9-]{36}$/i.test(sp.client)?sp.client:null;
  const finance=['admin','financeiro'].includes(profile.role);
  const sales=['admin','comercial'].includes(profile.role);
  const social=['admin','comercial','trafego'].includes(profile.role)&&!clientId;
  const canCreate=['admin','comercial','designer','trafego'].includes(profile.role);

  const [
    financialMetrics,activeProjects,lateTasks,clientRequests,queue,production,review,
    recentTasks,projects,monthlySeries,goal,internalClient,
  ]=await Promise.all([
    (finance||sales)
      ?supabase.rpc('dashboard_metrics',{p_from:from,p_to:to,p_client:clientId})
      :Promise.resolve({data:null,error:null}),
    (()=>{let q=supabase.from('projects').select('id',{count:'exact',head:true}).eq('status','em_andamento');if(clientId)q=q.eq('client_id',clientId);return q;})(),
    (()=>{let q=supabase.from('tasks').select('id,projects!inner(client_id)',{count:'exact',head:true})
      .lt('due_on',today).in('status',['solicitada','aguardando_cliente','a_fazer','em_andamento','produzido','enviado','ajustes','aprovado']);
      if(clientId)q=q.eq('projects.client_id',clientId);return q;})(),
    (()=>{let q=supabase.from('tasks').select('id,projects!inner(client_id)',{count:'exact',head:true}).eq('status','solicitada').eq('origin','cliente');
      if(clientId)q=q.eq('projects.client_id',clientId);return q;})(),
    (()=>{let q=supabase.from('tasks').select('id,projects!inner(client_id)',{count:'exact',head:true})
      .in('status',['solicitada','aguardando_cliente','a_fazer']);if(clientId)q=q.eq('projects.client_id',clientId);return q;})(),
    (()=>{let q=supabase.from('tasks').select('id,projects!inner(client_id)',{count:'exact',head:true})
      .in('status',['em_andamento','ajustes']);if(clientId)q=q.eq('projects.client_id',clientId);return q;})(),
    (()=>{let q=supabase.from('tasks').select('id,projects!inner(client_id)',{count:'exact',head:true})
      .in('status',['produzido','enviado','aprovado']);if(clientId)q=q.eq('projects.client_id',clientId);return q;})(),
    supabase.from('tasks').select('id,task_number,title,status,priority,due_on,project_id')
      .not('status','in','(entregue,cancelada)').order('created_at',{ascending:false}).limit(4),
    supabase.from('projects').select('id,name,client_id,clients(name)').order('created_at',{ascending:false}).limit(250),
    finance?supabase.rpc('finance_monthly_series',{p_months:6}):Promise.resolve({data:null,error:null}),
    finance?supabase.from('goals').select('basis,revenue_target').eq('period_type','mensal').eq('period_start',monthFrom).maybeSingle()
      :Promise.resolve({data:null,error:null}),
    social?supabase.from('clients').select('id').eq('name','MUVENS').maybeSingle()
      :Promise.resolve({data:null,error:null}),
  ]);

  const metrics=(financialMetrics.data??{}) as Record<string,number>;
  const metric=(name:string)=>Number(metrics[name]??0);
  const hasMetrics=Boolean(financialMetrics.data&&!financialMetrics.error);
  const count=(response:{count:number|null;error:unknown})=>response.error?null:(response.count??0);
  const late=count(lateTasks);
  const pending=count(clientRequests);
  const active=count(activeProjects);
  const statusesReady=!queue.error&&!production.error&&!review.error;
  const breakdown:ProductionSegment[]=[
    {label:'Na fila',count:queue.count??0,color:'#8E9592'},
    {label:'Em produção',count:production.count??0,color:'#A4BD24'},
    {label:'Revisão e entrega',count:review.count??0,color:'#DCEA1E'},
  ];
  const activeTasks=breakdown.reduce((sum,item)=>sum+item.count,0);
  const projectLookup=new Map((projects.data??[]).map(project=>[project.id,project]));
  const tasks=(recentTasks.data??[]) as Task[];
  const taskHeading=(task:Task)=>{
    const project=projectLookup.get(task.project_id);
    return taskDisplayTitle(task.task_number,one(project?.clients)?.name??(project?.name==='MUVENS'?'MUVENS':null),task.title);
  };
  const selectedLabel=MONTHS[selectedMonth-1]+' de '+selectedYear;
  const dailyNotes:string[]=[];
  if(pending!==null&&pending>0)dailyNotes.push(pending+' '+(pending===1?'pedido de cliente para analisar':'pedidos de clientes para analisar'));
  if(late!==null&&late>0)dailyNotes.push(late+' '+(late===1?'prazo vencido':'prazos vencidos'));
  const daySummary=late===null||pending===null
    ?'Acompanhe as entregas, os pedidos dos clientes e os resultados em um só lugar.'
    :dailyNotes.length?dailyNotes.join(' e ')+'.'
      :'Nenhum pedido de cliente pendente nem prazo vencido nos registros atuais.';
  const kpis:KPI[]=[
    ...(sales?[{title:'Leads no período',value:hasMetrics?formatNumber(metric('leads_received')):'—',
      description:'Novos contatos',href:'/crm',Icon:UsersRound,highlight:false}]:[]),
    {title:'Projetos ativos',value:active===null?'—':formatNumber(active),
      description:'Em andamento',href:'/projetos?view=projetos',Icon:FolderKanban,highlight:false},
    ...(finance?[{title:'Recebido no período',value:hasMetrics?money(metric('received')):'—',
      description:'Entradas confirmadas',href:'/financeiro',Icon:Wallet,highlight:true}]:[]),
    {title:'Prazos vencidos',value:late===null?'—':formatNumber(late),
      description:late!==null&&late>0?'Precisa de atenção':'Sem pendências vencidas',
      href:'/projetos?view=lista',Icon:Clock3,highlight:false},
  ];

  const [{data:rawSocial,error:socialMetricsError},{data:rawPosts,error:postsError}]=internalClient.data?.id?await Promise.all([
    supabase.from('social_period_metrics').select('platform,reach,impressions,engagements,link_clicks,source,metric_flags')
      .eq('client_id',internalClient.data.id).eq('period_start',monthFrom).eq('period_end',monthTo),
    supabase.from('social_post_metrics').select('id,post_title,platform,post_url,published_on,reach,views,interactions')
      .eq('client_id',internalClient.data.id).gte('published_on',monthFrom).lte('published_on',monthTo)
      .order('interactions',{ascending:false}).limit(2),
  ]):[{data:null,error:null},{data:null,error:null}];
  const socialPeriods=(rawSocial??[]) as SocialPeriod[];
  const bestPosts=(rawPosts??[]) as SocialPost[];
  const observed=(item:SocialPeriod,measure:'reach'|'engagements')=>
    item.source==='manual'||item.metric_flags?.[measure]===true;
  const sumObserved=(measure:'reach'|'engagements')=>{
    const available=socialPeriods.filter(p=>observed(p,measure));
    return available.length?formatNumber(available.reduce((sum,p)=>sum+Number(p[measure]??0),0)):'—';
  };
  const reachBars=(['instagram','facebook','linkedin'] as const).map(platform=>{
    const period=socialPeriods.find(p=>p.platform===platform);
    const isReported=period&&observed(period,'reach');
    return {
      name:NETWORKS[platform],value:isReported?Number(period.reach):null,
      detail:isReported?'Alcance informado':platform==='linkedin'&&period?.impressions
        ?formatNumber(period.impressions)+' impressões (outra métrica)':'Alcance ainda não disponível',
    };
  });

  const series=(monthlySeries.data??[]) as Array<{month:string;received:number;spent:number}>;
  const trend:MonthlyTrendPoint[]=series.map(entry=>({
    label:SHORT_MONTHS[Math.max(0,Number(entry.month.slice(5,7))-1)],
    received:Number(entry.received??0),spent:Number(entry.spent??0),
  }));
  const validMonth=from===monthFrom&&to===monthTo;
  const basis=(goal.data?.basis??'recebido') as Basis;
  const actual=basis==='contratado'?metric('contracted'):basis==='emitido'?metric('issued'):metric('received');
  const goalData=goal.data&&validMonth&&hasMetrics?goalProgress({
    target:Number(goal.data.revenue_target),basis,actual,pendingReceivables:metric('pending_in_period'),
    weightedPipeline:metric('pipeline_weighted'),elapsedFraction:elapsedFraction(from,to,today),
  }):null;

  return <div className="mx-auto max-w-[1320px] space-y-8 pb-12 sm:space-y-9">
    {/* 01 · Resumo do dia */}
    <section aria-labelledby="summary-title" className="relative overflow-hidden rounded-[26px] bg-[#0C0F0B] px-5 py-7 text-white sm:px-8 sm:py-9">
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-[280px] w-[280px] rounded-full bg-[#DCEA1E]/10 blur-[70px]"/>
      <div className="relative flex flex-wrap items-center justify-between gap-7">
        <div className="max-w-[670px]">
          <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.14em] text-[#DCEA1E]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#DCEA1E]"/> MUVENS · RESUMO DO DIA
          </div>
          <h1 id="summary-title" className="text-[29px] font-semibold tracking-[-.035em] sm:text-[39px]">O que importa hoje.</h1>
          <p className="mt-3 max-w-xl text-[14px] leading-6 text-white/70">{daySummary}</p>
          <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-white/50">
            <span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4"/> {dateBR(today)}</span>
            <span>Indicadores de {selectedLabel}</span>
          </div>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          {canCreate&&<Link href="/projetos/tarefas/nova" className="inline-flex items-center gap-2 rounded-xl bg-[#DCEA1E] px-4 py-3 text-sm font-semibold text-[#12150A] transition hover:bg-[#CFE011]">
            <Plus className="h-4 w-4"/> Criar tarefa
          </Link>}
          <form method="get" className="flex items-center gap-2 text-xs text-white/65">
            <label htmlFor="dashboard-month">Período</label>
            <input id="dashboard-month" type="month" name="m" defaultValue={selectedYear+'-'+String(selectedMonth).padStart(2,'0')}
              aria-label="Selecionar mês dos indicadores" className="min-w-0 rounded-lg border border-white/20 bg-white/[.08] px-2 py-2 text-xs text-white [color-scheme:dark]" />
            <button type="submit" className="rounded-lg border border-white/20 px-3 py-2 font-medium text-white transition hover:bg-white/10">Ver</button>
          </form>
        </div>
      </div>
    </section>

    {/* 02 · KPIs principais */}
    <section aria-labelledby="kpis-title">
      <SectionHeading id="kpis-title" number="01" title="Os números que importam" description="Um panorama rápido, sem abrir vários relatórios."/>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(kpi=><Link href={kpi.href} key={kpi.title}
          className={'group relative overflow-hidden rounded-2xl border border-line p-5 transition hover:-translate-y-0.5 hover:shadow-md '+
            (kpi.highlight?'bg-[#DCEA1E] text-[#181B12]':'bg-surface')}>
          <div className="flex items-center justify-between gap-3">
            <span className={'text-[12px] font-medium '+(kpi.highlight?'text-[#333E08]':'text-muted')}>{kpi.title}</span>
            <kpi.Icon className={'h-[17px] w-[17px] '+(kpi.highlight?'text-[#333E08]':'text-muted')} strokeWidth={1.8}/>
          </div>
          <div className="mt-5 text-[27px] font-semibold leading-none tracking-tight tabular-nums sm:text-[29px]">{kpi.value}</div>
          <div className={'mt-3 flex items-center justify-between gap-2 text-[11px] '+(kpi.highlight?'text-[#333E08]':'text-muted')}>
            {kpi.description}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1"/>
          </div>
        </Link>)}
      </div>
    </section>

    {/* 03 · Operação */}
    <section aria-labelledby="operations-title">
      <SectionHeading id="operations-title" number="02" title="A operação, em movimento"
        description="O andamento das demandas e o que a equipe precisa acompanhar."
        href="/projetos?view=kanban" linkLabel="Abrir quadro"/>
      <div className="grid gap-4 lg:grid-cols-[.9fr_1.1fr]">
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="mb-5 flex items-start justify-between">
            <div><p className="text-xs text-muted">Demandas em aberto</p>
              <p className="mt-2 text-4xl font-semibold tracking-tight tabular-nums">{statusesReady?formatNumber(activeTasks):'—'}</p></div>
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-subtle"><ChartNoAxesCombined className="h-5 w-5 text-muted"/></div>
          </div>
          {statusesReady?<ProductionFlow segments={breakdown}/>:<p className="py-6 text-sm text-muted">Não foi possível consultar as etapas neste momento.</p>}
          <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-4 text-xs text-muted">
            <Link href="/projetos?view=kanban" className="inline-flex items-center gap-1.5 transition hover:text-fg">
              <Lightbulb className="h-3.5 w-3.5"/> {pending===null?'—':pending} solicitações novas
            </Link>
            <Link href="/projetos?view=lista" className="inline-flex items-center gap-1.5 transition hover:text-fg">
              <CircleAlert className="h-3.5 w-3.5"/> {late===null?'—':late} prazos vencidos
            </Link>
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Tarefas para acompanhar</h3>
            <ClipboardList className="h-4 w-4 text-muted"/>
          </div>
          {recentTasks.error?<p role="alert" className="py-7 text-sm text-muted">Não foi possível carregar as tarefas agora.</p>
            :tasks.length?<div className="divide-y divide-line">
              {tasks.slice(0,3).map(task=><Link key={task.id} href={'/projetos/tarefas/'+task.id}
                className="group flex items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="line-clamp-2 text-[13px] font-semibold leading-5 group-hover:underline">{taskHeading(task)}</p>
                  <p className="mt-1.5 text-[11px] text-muted">
                    {TASK_STATUS[task.status]?.label??task.status}
                    {task.due_on?' · até '+dateBR(task.due_on):''}
                  </p>
                </div>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-1"/>
              </Link>)}
            </div>:<div className="flex min-h-[155px] flex-col items-center justify-center text-center">
              <CheckCircle2 className="h-7 w-7 text-muted"/>
              <p className="mt-3 text-sm font-medium">Nenhuma tarefa aberta registrada.</p>
              <p className="mt-1 text-xs text-muted">As próximas demandas aparecem aqui.</p>
            </div>}
        </div>
      </div>
    </section>

    {/* 04 · Marketing / redes */}
    {social&&<section aria-labelledby="marketing-title">
      <SectionHeading id="marketing-title" number="03" title="Marketing e redes sociais"
        description={'A presença digital da Muvens em '+MONTHS[selectedMonth-1]+'.'}
        href="/social-insights" linkLabel="Ver resultados completos"/>
      <div className="grid gap-4 lg:grid-cols-[1.12fr_.88fr]">
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="mb-5 grid grid-cols-2 gap-5 border-b border-line pb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] text-muted"><Instagram className="h-3.5 w-3.5"/> Alcance registrado</div>
              <div className="mt-2 text-[28px] font-semibold leading-none tabular-nums">{sumObserved('reach')}</div>
            </div>
            <div>
              <div className="text-[11px] text-muted">Interações</div>
              <div className="mt-2 text-[28px] font-semibold leading-none tabular-nums">{sumObserved('engagements')}</div>
            </div>
          </div>
          {socialMetricsError?<p className="text-sm text-muted">Os indicadores não estão disponíveis agora.</p>:<ChannelBars items={reachBars}/>}
          <p className="mt-4 text-[10px] leading-5 text-muted">Alcance somado por canal não equivale a pessoas únicas. Impressões do LinkedIn não são somadas ao alcance.</p>
        </div>
        <div className="flex flex-col justify-between rounded-2xl bg-[#11150E] p-5 text-white sm:p-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-[.14em] text-[#DCEA1E]">Post em destaque</span>
              <TrendingUp className="h-5 w-5 text-[#DCEA1E]"/>
            </div>
            {postsError?<p className="mt-8 text-sm text-white/60">Os resultados das publicações estão indisponíveis.</p>
              :bestPosts.length?<div className="mt-6">
                <span className="text-xs text-white/50">{NETWORKS[bestPosts[0].platform]??bestPosts[0].platform} · {dateBR(bestPosts[0].published_on)}</span>
                <h3 className="mt-3 line-clamp-3 text-[23px] font-semibold leading-tight tracking-tight">{bestPosts[0].post_title}</h3>
                <div className="mt-7 flex items-baseline gap-2">
                  <span className="text-[34px] font-semibold text-[#DCEA1E] tabular-nums">{formatNumber(bestPosts[0].interactions)}</span>
                  <span className="text-xs text-white/55">interações</span>
                </div>
              </div>:<div className="mt-7">
                <h3 className="text-xl font-semibold">O próximo destaque pode aparecer aqui.</h3>
                <p className="mt-3 text-sm leading-6 text-white/60">Conecte suas contas ou registre os resultados para descobrir seus posts de melhor desempenho.</p>
              </div>}
          </div>
          <Link href="/social-insights" className="mt-7 inline-flex items-center gap-2 self-start text-xs font-semibold text-[#DCEA1E]">
            {bestPosts.length?'Ver desempenho do conteúdo':'Conectar ou registrar resultados'} <ArrowRight className="h-4 w-4"/>
          </Link>
        </div>
      </div>
    </section>}

    {/* 05 · Meta e tendência */}
    {finance&&<section aria-labelledby="goals-title">
      <SectionHeading id="goals-title" number="04" title="Meta e tendência"
        description="Como está o faturamento em relação ao objetivo e aos últimos meses."
        href="/financeiro" linkLabel="Abrir financeiro"/>
      <div className="grid gap-4 lg:grid-cols-[.8fr_1.2fr]">
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h3 className="text-sm font-semibold">Meta do mês</h3>
          {goal.error||financialMetrics.error?<p className="mt-6 text-sm text-muted">Não foi possível consultar a meta ou os resultados deste período.</p>
            :goalData&&goal.data?<div className="mt-1 flex flex-wrap items-center justify-center gap-5 sm:justify-start">
              <GoalRing percent={goalData.percent}/>
              <div className="min-w-[145px] flex-1">
                <p className="text-xs text-muted">Realizado</p>
                <p className="mt-1 text-xl font-semibold">{money(actual)}</p>
                <p className="mt-3 text-xs text-muted">Meta estabelecida</p>
                <p className="mt-1 text-sm font-semibold">{money(goal.data.revenue_target)}</p>
                <Link href="/metas" className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-muted hover:text-fg">
                  Ajustar meta <ArrowRight className="h-3 w-3"/>
                </Link>
              </div>
            </div>:<div className="flex min-h-[158px] flex-col justify-center">
              <p className="text-sm font-medium">{validMonth?'Sua meta ainda não está definida.':'Selecione o mês completo para acompanhar a meta.'}</p>
              <p className="mt-1 text-xs leading-5 text-muted">Quando estiver cadastrada, mostraremos o progresso aqui.</p>
              <Link href="/metas" className="mt-4 inline-flex items-center gap-2 self-start text-xs font-semibold underline">Definir meta <ArrowRight className="h-4 w-4"/></Link>
            </div>}
        </div>
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Entradas e saídas</h3>
            <span className="text-[11px] text-muted">Últimos seis meses</span>
          </div>
          {monthlySeries.error?<p className="flex min-h-[158px] items-center justify-center text-sm text-muted">Não foi possível carregar a evolução financeira.</p>
            :<MonthlyTrend data={trend}/>}
        </div>
      </div>
    </section>}

    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-xs text-muted">
      <p>Mais detalhes ficam nos módulos próprios, sem sobrecarregar este painel.</p>
      <div className="flex flex-wrap items-center gap-4">
        {sales&&<Link href="/crm" className="font-medium hover:text-fg">Comercial</Link>}
        {finance&&<Link href="/financeiro" className="font-medium hover:text-fg">Financeiro</Link>}
        <Link href="/projetos" className="font-medium hover:text-fg">Projetos</Link>
      </div>
    </div>
  </div>;
}
