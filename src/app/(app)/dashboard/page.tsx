import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight, Bell, CalendarDays,
  ClipboardCheck, Clock3, FileSearch, FolderKanban, Heart,
  Instagram, Megaphone, MessageCircle, Plus, Sparkles,
  TrendingUp, UsersRound, Wallet,
} from 'lucide-react';
import { requireModule } from '@/lib/session';
import { MODULES } from '@/lib/permissions';
import { dateBR, money } from '@/lib/format';
import { monthRange, TASK_STATUS, todayBR } from '@/lib/domain';
import { taskDisplayTitle } from '@/lib/projects/task-label';
import { HomeSearchButton } from '@/components/HomeSearchButton';

export const metadata = { title: 'Início | MUVENS OS' };
export const dynamic = 'force-dynamic';

const number=(v:unknown)=>Number(v??0).toLocaleString('pt-BR');
const MONTHS=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const NETWORKS:Record<string,string>={instagram:'Instagram',facebook:'Facebook',linkedin:'LinkedIn'};

type Task={id:string;task_number:number|null;title:string;status:string;priority:string;due_on:string|null;project_id:string;assignee_id:string|null};
type QuickAction={label:string;href:string;Icon:LucideIcon;tint:string;module:string};
type SocialPeriod={platform:string;reach:number;engagements:number;source:string;metric_flags:Record<string,unknown>|null};
type SocialPost={id:string;post_title:string;platform:string;published_on:string;post_url:string|null;interactions:number;reach:number};
type Lead={id:string;name:string;company:string|null;created_at:string};
type Plan={id:string;title:string;channel:string|null;status:string;planned_on:string|null};

const actionItems:QuickAction[]=[
  {label:'Novo lead',href:'/crm/novo',Icon:UsersRound,tint:'bg-[#E8E5FF] text-[#4C3CB3]',module:'crm'},
  {label:'Conteúdos',href:'/marketing?brand=muvens&tab=calendar',Icon:FileSearch,tint:'bg-[#F6E6E9] text-[#BD5375]',module:'marketing'},
  {label:'Nova tarefa',href:'/projetos/tarefas/nova',Icon:Plus,tint:'bg-[#DCEA1E] text-[#14190A]',module:'projetos'},
  {label:'Projetos',href:'/projetos',Icon:FolderKanban,tint:'bg-[#E5E8EB] text-[#4E606D]',module:'projetos'},
  {label:'Calendário',href:'/calendario',Icon:CalendarDays,tint:'bg-[#E1EFF5] text-[#28718A]',module:'calendario'},
  {label:'Anúncios',href:'/trafego?brand=muvens',Icon:Megaphone,tint:'bg-[#FFF0D8] text-[#B97723]',module:'trafego'},
  {label:'Central MKT',href:'/marketing?brand=muvens',Icon:Instagram,tint:'bg-[#FBE5F2] text-[#AC427D]',module:'marketing'},
  {label:'Financeiro',href:'/financeiro',Icon:Wallet,tint:'bg-[#DBF2E8] text-[#226953]',module:'financeiro'},
];

function FeedTitle({title,subtitle,href,linkLabel='Ver mais'}:{
  title:string;subtitle?:string;href?:string;linkLabel?:string;
}) {
  return <div className="mb-4 flex items-start justify-between gap-4">
    <div><h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
      {subtitle&&<p className="mt-1 text-xs leading-5 text-muted">{subtitle}</p>}</div>
    {href&&<Link href={href} className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-muted hover:text-fg">
      {linkLabel} <ArrowRight className="h-3.5 w-3.5"/>
    </Link>}
  </div>;
}

function EmptyMini({text}:{text:string}) {
  return <div className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-xs leading-6 text-muted">{text}</div>;
}

function greet() {
  const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
  return hour<12?'Bom dia':hour<18?'Boa tarde':'Boa noite';
}

export default async function Inicio() {
  const {supabase,profile}=await requireModule('dashboard');
  const today=todayBR();
  const [year,month]=today.slice(0,7).split('-').map(Number);
  const {from,to}=monthRange(year,month);
  const can=(module:string)=>MODULES.some(m=>m.key===module&&m.roles.includes(profile.role));
  const admin=profile.role==='admin';
  const finance=can('financeiro');
  const crm=can('crm');
  const social=can('marketing');
  const name=profile.full_name?.trim().split(/\s+/)[0]||'equipe';
  const shortcuts=actionItems.filter(action=>can(action.module));

  const [
    mine,recent,pending,late,projectsActive,projectRows,clientRows,
    lastLeads,calendar,unread,financial,goal,internalClient,
  ]=await Promise.all([
    supabase.from('tasks').select('id,task_number,title,status,priority,due_on,project_id,assignee_id')
      .eq('assignee_id',profile.id).not('status','in','(entregue,cancelada)')
      .order('created_at',{ascending:false}).limit(4),
    supabase.from('tasks').select('id,task_number,title,status,priority,due_on,project_id,assignee_id')
      .not('status','in','(entregue,cancelada)')
      .order('created_at',{ascending:false}).limit(4),
    supabase.from('tasks').select('id',{count:'exact',head:true}).eq('status','solicitada').eq('origin','cliente'),
    supabase.from('tasks').select('id',{count:'exact',head:true})
      .lt('due_on',today).in('status',['solicitada','aguardando_cliente','a_fazer','em_andamento','produzido','enviado','ajustes','aprovado']),
    supabase.from('projects').select('id',{count:'exact',head:true}).eq('status','em_andamento'),
    supabase.from('projects').select('id,name,client_id').order('created_at',{ascending:false}).limit(250),
    supabase.from('clients').select('id,name').order('name').limit(250),
    crm?supabase.from('leads').select('id,name,company,created_at')
      .order('created_at',{ascending:false}).limit(2):Promise.resolve({data:null,error:null}),
    supabase.from('marketing_activities').select('id,title,channel,status,planned_on')
      .gte('planned_on',today).order('planned_on',{ascending:true}).limit(3),
    supabase.from('notifications').select('id',{count:'exact',head:true}).is('read_at',null),
    (finance||crm)?supabase.rpc('dashboard_metrics',{p_from:from,p_to:to,p_client:null})
      :Promise.resolve({data:null,error:null}),
    finance?supabase.from('goals').select('revenue_target,basis')
      .eq('period_type','mensal').eq('period_start',from).maybeSingle()
      :Promise.resolve({data:null,error:null}),
    social?supabase.from('clients').select('id').eq('name','MUVENS').maybeSingle()
      :Promise.resolve({data:null,error:null}),
  ]);

  const projectMap=new Map((projectRows.data??[]).map(p=>[p.id,p]));
  const clientMap=new Map((clientRows.data??[]).map(c=>[c.id,c.name]));
  const titleFor=(t:Task)=>{
    const p=projectMap.get(t.project_id);
    return taskDisplayTitle(t.task_number,p?clientMap.get(p.client_id)??p.name:null,t.title);
  };
  const tasks=((mine.data?.length?mine.data:recent.data)??[]) as Task[];
  const taskError=Boolean(mine.error||recent.error);
  const pendingNumber=pending.error?null:(pending.count??0);
  const lateNumber=late.error?null:(late.count??0);
  const activeNumber=projectsActive.error?null:(projectsActive.count??0);
  const alerts=unread.error?null:(unread.count??0);
  const snapshot=(financial.data??{}) as Record<string,number>;
  const hasFinancial=!financial.error&&Boolean(financial.data);
  const goalAmount=Number(goal.data?.revenue_target??0);
  const goalBasis=goal.data?.basis??'recebido';
  const goalActual=Number(goalBasis==='contratado'?snapshot.contracted??0:goalBasis==='emitido'?snapshot.issued??0:snapshot.received??0);
  const goalLabel=goalBasis==='contratado'?'contratado':goalBasis==='emitido'?'emitido':'recebido';
  const goalPercent=goalAmount>0&&hasFinancial?Math.max(0,Math.round(goalActual/goalAmount*100)):null;
  const periodNote=MONTHS[month-1]+' de '+year;

  const [{data:socialPeriods,error:socialError},{data:topPosts,error:postError}]=internalClient.data?.id?await Promise.all([
    supabase.from('social_period_metrics').select('platform,reach,engagements,source,metric_flags')
      .eq('client_id',internalClient.data.id).eq('period_start',from).eq('period_end',to),
    supabase.from('social_post_metrics').select('id,post_title,platform,published_on,post_url,interactions,reach')
      .eq('client_id',internalClient.data.id).gte('published_on',from).lte('published_on',to)
      .order('interactions',{ascending:false}).limit(1),
  ]):[{data:null,error:null},{data:null,error:null}];
  const platforms=(socialPeriods??[]) as SocialPeriod[];
  const featuredPost=(topPosts??[] as SocialPost[])[0]??null;
  const known=(p:SocialPeriod,key:'reach'|'engagements')=>p.source==='manual'||p.metric_flags?.[key]===true;
  const socialMetric=(key:'reach'|'engagements')=>{
    const rows=platforms.filter(p=>known(p,key));
    return rows.length?number(rows.reduce((sum,p)=>sum+Number(p[key]??0),0)):'—';
  };
  const dailyNotes=[
    ...(pendingNumber!==null&&pendingNumber>0?[pendingNumber+' '+(pendingNumber===1?'solicitação nova':'solicitações novas')]:[]),
    ...(lateNumber!==null&&lateNumber>0?[lateNumber+' '+(lateNumber===1?'prazo vencido':'prazos vencidos')]:[]),
  ];
  const summary=pendingNumber===null||lateNumber===null
    ?'Veja as tarefas e atualizações da agência em um só lugar.'
    :dailyNotes.length
      ?'Hoje há '+dailyNotes.join(' e ')+' para acompanhar.'
      :'Sem solicitações pendentes ou prazos vencidos nos registros atuais.';

  return <div className="mx-auto max-w-[1270px] space-y-6 sm:space-y-8">
    {/* Cabeçalho compacto para a home. */}
    <header className="flex items-start justify-between gap-3 px-1 sm:items-center">
      <div>
        <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.18em] text-muted">
          <span className="h-2 w-2 rounded-full bg-[#A9C900]"/> MUVENS OS <span className="font-normal tracking-normal">· {dateBR(today)}</span>
        </div>
        <h1 className="mt-2 text-[27px] font-semibold leading-tight tracking-[-.04em] sm:text-[36px]">{greet()}, {name}.</h1>
        <p className="mt-1 text-[13px] text-muted">Acompanhe tarefas, clientes, marketing e campanhas da agência em um só lugar.</p>
      </div>
      <div className="flex shrink-0 gap-2 lg:hidden">
        <Link href="/alertas" aria-label={'Notificações'+(alerts?' não lidas: '+alerts:'')}
          className="relative grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface">
          <Bell className="h-[19px] w-[19px]"/>
          {alerts!==null&&alerts>0&&<span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#DCEA1E] px-1 text-[9px] font-bold text-black">{alerts>9?'9+':alerts}</span>}
        </Link>
        <HomeSearchButton />
      </div>
    </header>

    {/* Atalhos tipo stories, mas ações reais do sistema. */}
    <section aria-labelledby="quick-access-title" className="rounded-[22px] border border-line bg-surface py-4 sm:py-5">
      <div className="mb-3 flex items-center justify-between gap-3 px-4 sm:px-5">
        <h2 id="quick-access-title" className="text-[13px] font-semibold">Acesso rápido</h2>
        <span className="text-[11px] text-muted">Deslize para ver mais <ArrowRight className="ml-1 inline h-3 w-3"/></span>
      </div>
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:thin] sm:gap-5 sm:px-5">
        {shortcuts.map((item,i)=><Link href={item.href} key={item.href}
          className="group flex w-[77px] shrink-0 snap-start flex-col items-center gap-2 text-center sm:w-[92px]">
          <span className={'relative grid h-[62px] w-[62px] place-items-center rounded-full border-[3px] border-surface shadow-[0_0_0_2px_rgba(185,201,65,.28)] transition-transform duration-150 group-hover:scale-105 sm:h-[70px] sm:w-[70px] '+item.tint}>
            <item.Icon className="h-[23px] w-[23px]" strokeWidth={1.8}/>
            {i===0&&<span aria-hidden className="absolute -right-0.5 -bottom-0.5 grid h-5 w-5 place-items-center rounded-full border-[2px] border-surface bg-[#DCEA1E] text-[12px] font-semibold text-black">+</span>}
          </span>
          <span className="text-[11px] font-medium leading-4">{item.label}</span>
        </Link>)}
      </div>
    </section>

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.58fr)_minmax(300px,.9fr)]">
      {/* Feed, em ordem de prioridade operacional. */}
      <div className="min-w-0 space-y-5">
        <div className="flex items-center justify-between gap-3 px-1">
          <h2 className="text-lg font-semibold tracking-tight">Acontecendo na Muvens</h2>
          <span className="text-xs text-muted">Seu feed da agência</span>
        </div>

        <article className="overflow-hidden rounded-[23px] border border-line bg-surface">
          <div className="flex items-center gap-3 px-5 pb-0 pt-5 sm:px-6 sm:pt-6">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-[#DCEA1E]"><Sparkles className="h-5 w-5 text-black"/></div>
            <div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">Hoje na Muvens</h3><p className="text-[11px] text-muted">Um resumo para começar</p></div>
            <span className="rounded-full bg-subtle px-3 py-1 text-[10px] font-semibold text-muted">HOJE</span>
          </div>
          <div className="px-5 py-5 sm:px-6">
            <p className="text-[21px] font-semibold leading-snug tracking-[-.03em] sm:text-[25px]">{summary}</p>
            <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-subtle/50 p-3.5 sm:gap-4 sm:p-4">
              {[
                {label:'Projetos ativos',value:activeNumber,href:'/projetos?view=projetos'},
                {label:'Pedidos novos',value:pendingNumber,href:'/projetos?view=kanban'},
                {label:'Prazos vencidos',value:lateNumber,href:'/projetos?view=lista'},
              ].map(item=><Link key={item.label} href={item.href} className="min-w-0 text-center">
                <div className="text-[23px] font-semibold tabular-nums sm:text-[29px]">{item.value===null?'—':number(item.value)}</div>
                <div className="mt-1 text-[10px] leading-4 text-muted sm:text-[11px]">{item.label}</div>
              </Link>)}
            </div>
          </div>
          <div className="flex justify-end border-t border-line px-5 py-3 sm:px-6">
            <Link href="/dashboard/analitico" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-fg">
              Abrir indicadores <ArrowRight className="h-4 w-4"/>
            </Link>
          </div>
        </article>

        <article className="rounded-[23px] border border-line bg-surface p-5 sm:p-6">
          <FeedTitle title="Demandas da equipe" subtitle="O que está em aberto e merece acompanhamento"
            href="/projetos?view=kanban" linkLabel="Abrir quadro"/>
          {taskError?<EmptyMini text="Não conseguimos consultar as tarefas agora. Elas continuam disponíveis no módulo Projetos."/>:
            tasks.length?<div className="divide-y divide-line">
              {tasks.slice(0,3).map(task=><Link key={task.id} href={'/projetos/tarefas/'+task.id}
                className="group flex items-start gap-3 py-3.5 first:pt-0 last:pb-0">
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-subtle"><ClipboardCheck className="h-4 w-4 text-muted"/></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold leading-5 group-hover:underline">{titleFor(task)}</span>
                  <span className="mt-1 block text-[11px] leading-4 text-muted">
                    {TASK_STATUS[task.status]?.label??task.status}{task.due_on?' · Entrega '+dateBR(task.due_on):''}
                  </span>
                </span>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted"/>
              </Link>)}
            </div>:<EmptyMini text="Nenhuma tarefa aberta encontrada. Quando a equipe criar demandas, elas aparecerão aqui."/>}
        </article>

        {crm&&<article className="rounded-[23px] border border-line bg-surface p-5 sm:p-6">
          <FeedTitle title="Novos contatos" subtitle="As conversas mais recentes que chegaram ao CRM"
            href="/crm" linkLabel="Ver CRM"/>
          {lastLeads.error?<EmptyMini text="Não conseguimos carregar os novos contatos agora."/>:
            lastLeads.data?.length?<div className="space-y-3">
              {((lastLeads.data??[]) as Lead[]).map(lead=><Link key={lead.id} href={'/crm/'+lead.id}
                className="group flex items-center gap-3 rounded-2xl border border-line p-3.5 hover:bg-subtle/40">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#DCEA1E]/20 text-xs font-semibold">
                  {lead.name.trim().slice(0,1).toUpperCase()||'L'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{lead.name}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted">{lead.company||'Contato do CRM'}</span>
                </span>
                <ArrowRight className="h-4 w-4 text-muted"/>
              </Link>)}
            </div>:<EmptyMini text="Os próximos leads cadastrados aparecerão aqui."/>}
        </article>}

        {social&&<article className="overflow-hidden rounded-[23px] border border-line bg-surface">
          <div className="px-5 pt-5 sm:px-6 sm:pt-6">
            <FeedTitle title="Conteúdo em destaque" subtitle="Uma publicação da Muvens com resultados registrados"
              href="/marketing?brand=muvens&tab=analytics" linkLabel="Ver redes"/>
          </div>
          {postError?<div className="px-5 pb-5"><EmptyMini text="Os resultados das publicações estão indisponíveis agora."/></div>:
            featuredPost?<div className="px-4 pb-5 sm:px-5 sm:pb-6">
              <div className="relative flex min-h-[195px] flex-col justify-between overflow-hidden rounded-[18px] bg-[#11170F] px-6 py-6 text-white sm:min-h-[230px] sm:px-8">
                <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-[#DCEA1E]/15 blur-[50px]"/>
                <div className="relative flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.14em] text-[#DCEA1E]">
                  <img src="/logo-muvens.svg" alt="" className="h-5 w-5"/> MUVENS · {NETWORKS[featuredPost.platform]??featuredPost.platform}
                </div>
                <h3 className="relative mt-5 max-w-[460px] text-[24px] font-semibold leading-[1.18] tracking-[-.035em] sm:text-[30px]">
                  {featuredPost.post_title}
                </h3>
                <span className="relative mt-5 text-[11px] text-white/50">Publicação de {dateBR(featuredPost.published_on)}</span>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3 px-1">
                <div className="flex items-center gap-2 text-xs text-muted">
                  <Heart className="h-4 w-4"/> <strong className="text-fg">{number(featuredPost.interactions)}</strong> interações
                  {featuredPost.reach>0&&<span> · {number(featuredPost.reach)} de alcance</span>}
                </div>
                {featuredPost.post_url?<a href={featuredPost.post_url} target="_blank" rel="noopener noreferrer"
                  className="text-[11px] font-semibold underline underline-offset-2">Abrir post</a>
                  :<Link href="/marketing?brand=muvens&tab=analytics" className="text-[11px] font-semibold underline">Ver detalhes</Link>}
              </div>
            </div>:<div className="px-5 pb-5 sm:px-6 sm:pb-6"><EmptyMini text="Quando tivermos resultados de publicações, o conteúdo que mais gerou interações aparecerá aqui."/></div>}
        </article>}

        <article className="rounded-[23px] border border-line bg-surface p-5 sm:p-6">
          <FeedTitle title="Próximos conteúdos e ações" subtitle="O que está programado no calendário de marketing"
            href="/calendario" linkLabel="Ver calendário"/>
          {calendar.error?<EmptyMini text="Não conseguimos carregar o calendário de marketing neste momento."/>:
            calendar.data?.length?<div className="divide-y divide-line">
              {((calendar.data??[]) as Plan[]).map(entry=><div key={entry.id} className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-subtle"><CalendarDays className="h-4 w-4 text-muted"/></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{entry.title}</span>
                  <span className="mt-1 block truncate text-[11px] text-muted">{entry.channel||'Canal em planejamento'}</span>
                </span>
                <span className="shrink-0 text-[11px] font-medium text-muted">{entry.planned_on?dateBR(entry.planned_on):'—'}</span>
              </div>)}
            </div>:<EmptyMini text="Nenhuma ação futura cadastrada. O calendário é o lugar para organizar as próximas publicações e campanhas."/>}
        </article>
      </div>

      {/* Coluna de leitura rápida; no mobile entra após o feed. */}
      <aside aria-label="Resumo e atalhos da agência" className="min-w-0 space-y-5 xl:sticky xl:top-6">
        <section className="rounded-[23px] border border-line bg-surface p-5 sm:p-6">
          <FeedTitle title="Seu dia em um olhar" subtitle={periodNote}/>
          <div className="space-y-3">
            <Link href="/projetos" className="flex items-center justify-between gap-3 rounded-xl bg-subtle/55 px-3.5 py-3">
              <span className="flex items-center gap-2 text-[12px] font-medium"><FolderKanban className="h-4 w-4 text-muted"/> Projetos ativos</span>
              <span className="text-base font-semibold tabular-nums">{activeNumber===null?'—':number(activeNumber)}</span>
            </Link>
            <Link href="/projetos?view=kanban" className="flex items-center justify-between gap-3 rounded-xl bg-subtle/55 px-3.5 py-3">
              <span className="flex items-center gap-2 text-[12px] font-medium"><MessageCircle className="h-4 w-4 text-muted"/> Pedidos novos</span>
              <span className="text-base font-semibold tabular-nums">{pendingNumber===null?'—':number(pendingNumber)}</span>
            </Link>
            <Link href="/alertas" className="flex items-center justify-between gap-3 rounded-xl bg-subtle/55 px-3.5 py-3">
              <span className="flex items-center gap-2 text-[12px] font-medium"><Bell className="h-4 w-4 text-muted"/> Notificações</span>
              <span className="text-base font-semibold tabular-nums">{alerts===null?'—':number(alerts)}</span>
            </Link>
          </div>
        </section>

        {social&&<section className="rounded-[23px] border border-line bg-surface p-5 sm:p-6">
          <FeedTitle title="Redes sociais" subtitle={'Resultados registrados em '+MONTHS[month-1]}
            href="/marketing?brand=muvens&tab=analytics"/>
          {socialError?<EmptyMini text="Os indicadores sociais estão temporariamente indisponíveis."/>:
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#DCEA1E]/15 p-4">
              <div className="text-[11px] font-medium text-muted">Alcance</div>
              <div className="mt-2 text-2xl font-semibold tabular-nums">{socialMetric('reach')}</div>
            </div>
            <div className="rounded-2xl bg-subtle/70 p-4">
              <div className="text-[11px] font-medium text-muted">Interações</div>
              <div className="mt-2 text-2xl font-semibold tabular-nums">{socialMetric('engagements')}</div>
            </div>
          </div>}
          <p className="mt-3 text-[10px] leading-5 text-muted">Alcance só aparece quando a plataforma fornece esse indicador; métricas ausentes não são zeros.</p>
          {admin&&<Link href="/marketing?brand=muvens&tab=integrations" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-fg">
            Gerenciar conexões <ArrowRight className="h-3.5 w-3.5"/>
          </Link>}
        </section>}

        {finance&&<section className="overflow-hidden rounded-[23px] bg-[#121710] p-5 text-white sm:p-6">
          <div className="flex items-center justify-between gap-3"><h2 className="text-[15px] font-semibold">Meta da Muvens</h2><TrendingUp className="h-5 w-5 text-[#DCEA1E]"/></div>
          {goal.error||financial.error?<p className="mt-5 text-xs text-white/60">A meta não está disponível no momento.</p>:
          goalAmount>0?<div className="mt-5">
            <div className="flex items-end justify-between gap-3">
              <span className="text-[30px] font-semibold tabular-nums">{goalPercent===null?'—':goalPercent+'%'}</span>
              <span className="pb-1 text-xs text-white/60">da meta do mês</span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/15" role="progressbar"
              aria-valuenow={Math.min(goalPercent??0,100)} aria-valuemin={0} aria-valuemax={100}
              aria-label="Progresso da meta mensal">
              <div className="h-full rounded-full bg-[#DCEA1E]" style={{width:Math.min(goalPercent??0,100)+'%'}}/>
            </div>
            <p className="mt-3 text-xs leading-5 text-white/60">{money(goalActual)} {goalLabel} de {money(goalAmount)} previstos.</p>
          </div>:<p className="mt-5 text-sm leading-6 text-white/60">Ainda não há meta de faturamento para este mês.</p>}
          <Link href="/metas" className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#DCEA1E]">
            {goalAmount>0?'Acompanhar meta':'Definir meta'} <ArrowRight className="h-4 w-4"/>
          </Link>
        </section>}

        {can('trafego')&&<section className="rounded-[23px] border border-line bg-surface p-5 sm:p-6">
          <div className="mb-3 flex items-center gap-2"><Megaphone className="h-4 w-4 text-muted"/><h2 className="text-sm font-semibold">Campanhas</h2></div>
          <p className="text-xs leading-6 text-muted">Acompanhe os anúncios da agência no módulo de Tráfego Pago. As métricas da Meta Ads serão exibidas aqui quando a integração estiver ativa.</p>
          <Link href="/trafego?brand=muvens" className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold">Ver campanhas <ArrowRight className="h-4 w-4"/></Link>
        </section>}

        <div className="px-1 text-[11px] leading-5 text-muted">
          Os números desta Home vêm dos registros do MUVENS OS e das integrações autorizadas.
          <Link href="/dashboard/analitico" className="mt-2 flex items-center gap-1 font-semibold underline underline-offset-2">Abrir Dashboard detalhado <ArrowRight className="h-3.5 w-3.5"/></Link>
        </div>
      </aside>
    </div>
  </div>;
}
