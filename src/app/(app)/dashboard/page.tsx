import Link from 'next/link';
import {ArrowRight,Bell,CalendarDays,ClipboardCheck,Plus,UsersRound,Megaphone,TrendingUp,AlertCircle} from 'lucide-react';
import {requireModule} from '@/lib/session';
import {canAccess} from '@/lib/permissions';
import {dateBR,money} from '@/lib/format';
import {monthRange,TASK_STATUS,todayBR} from '@/lib/domain';
import {taskDisplayTitle,taskProjectClientName,type TaskProjectRelation} from '@/lib/projects/task-label';
import {HomeSearchButton} from '@/components/HomeSearchButton';

export const metadata={title:'Início | MUVENS OS'};
export const dynamic='force-dynamic';
type Task={id:string;task_number:number|null;title:string;status:string;priority:string;due_on:string|null;projects:TaskProjectRelation|TaskProjectRelation[]|null};
type Lead={id:string;name:string;company:string|null;created_at:string};
const fmt=(n:number|null)=>n===null?'—':n.toLocaleString('pt-BR');
const dueLink='/projetos?view=lista';
function PanelTitle({title,href,label='Ver todos'}:{title:string;href:string;label?:string}){
 return <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-base font-semibold">{title}</h2><Link href={href} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-muted hover:text-fg">{label}<ArrowRight className="h-3.5 w-3.5"/></Link></div>;
}
function Message({children}:{children:React.ReactNode}){return <p className="rounded-lg bg-subtle/50 p-3 text-xs text-muted">{children}</p>;}
export default async function Inicio(){
 const {supabase,profile}=await requireModule('dashboard');
 const today=todayBR(),[year,month]=today.slice(0,7).split('-').map(Number),{from,to}=monthRange(year,month);
 const crm=canAccess(profile.role,'crm'),finance=canAccess(profile.role,'financeiro'),marketing=canAccess(profile.role,'marketing'),traffic=canAccess(profile.role,'trafego');
 const open=['solicitada','aguardando_cliente','a_fazer','em_andamento','produzido','enviado','ajustes','aprovado'];
 const [tasks,openCount,lateCount,requests,leads,leadCount,unread,financial,goal]=await Promise.all([
  supabase.from('tasks').select('id,task_number,title,status,priority,due_on,projects(name,clients(name))').in('status',open).order('due_on',{ascending:true,nullsFirst:false}).limit(5),
  supabase.from('tasks').select('id',{count:'exact',head:true}).in('status',open),
  supabase.from('tasks').select('id',{count:'exact',head:true}).lt('due_on',today).in('status',open),
  supabase.from('tasks').select('id',{count:'exact',head:true}).eq('status','solicitada').eq('origin','cliente'),
  crm?supabase.from('leads').select('id,name,company,created_at').order('created_at',{ascending:false}).limit(4):Promise.resolve({data:null,error:null}),
  crm?supabase.from('leads').select('id',{count:'exact',head:true}).gte('created_at',today+'T00:00:00-03:00'):Promise.resolve({count:null,error:null}),
  supabase.from('notifications').select('id',{count:'exact',head:true}).is('read_at',null),
  finance?supabase.rpc('dashboard_metrics',{p_from:from,p_to:to,p_client:null}):Promise.resolve({data:null,error:null}),
  finance?supabase.from('goals').select('revenue_target,basis').eq('period_type','mensal').eq('period_start',from).maybeSingle():Promise.resolve({data:null,error:null})
 ]);
 const count=(q:{count:number|null;error:unknown})=>q.error?null:q.count??0;
 const alerts=count(unread),late=count(lateCount);
 const metrics=[
  {label:'Tarefas abertas',value:count(openCount),href:'/projetos',Icon:ClipboardCheck},
  {label:'Prazos vencidos',value:late,href:dueLink,Icon:AlertCircle},
  {label:'Solicitações do cliente',value:count(requests),href:'/projetos?status=solicitada',Icon:CalendarDays},
  ...(crm?[{label:'Leads de hoje',value:count(leadCount),href:'/crm',Icon:UsersRound}]:[])
 ];
 const snapshot=(financial.data??{}) as Record<string,number>;
 const target=Number(goal.data?.revenue_target??0),basis=goal.data?.basis??'recebido';
 const actual=Number(basis==='contratado'?snapshot.contracted??0:basis==='emitido'?snapshot.issued??0:snapshot.received??0);
 const percent=target>0&&!financial.error&&financial.data?Math.max(0,Math.round(actual/target*100)):null;
 const name=profile.full_name?.trim().split(/\s+/)[0]||'equipe';
 const canWrite=['admin','comercial','designer','trafego'].includes(profile.role);
 return <main className="mx-auto max-w-[1180px] space-y-5">
  <header className="flex flex-wrap items-center justify-between gap-3">
   <div><p className="text-xs text-muted">{dateBR(today)}</p><h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Olá, {name}.</h1><p className="mt-1 text-xs text-muted">Prioridades da agência</p></div>
   <div className="flex flex-wrap items-center gap-2">
    <div className="flex items-center gap-2 lg:hidden"><Link href="/alertas" aria-label={'Notificações: '+fmt(alerts)} className="btn btn-sm"><Bell className="h-4 w-4"/>{alerts!==null&&alerts>0&&fmt(alerts)}</Link><HomeSearchButton/></div>
    {crm&&<Link href="/crm/novo" className="btn btn-sm"><Plus className="h-4 w-4"/>Novo lead</Link>}
    {canWrite&&<Link href="/projetos/tarefas/nova" className="btn btn-sm btn-primary"><Plus className="h-4 w-4"/>Nova tarefa</Link>}
   </div>
  </header>
  <section aria-label="Indicadores operacionais" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
   {metrics.map(m=><Link key={m.label} href={m.href} className="card !p-4 transition hover:border-lime/50"><span className="flex items-center gap-2 text-xs text-muted"><m.Icon className="h-4 w-4 shrink-0"/>{m.label}</span><span className={'mt-2 block text-2xl font-semibold tabular-nums '+(m.label==='Prazos vencidos'&&late!==null&&late>0?'text-danger':'')}>{fmt(m.value)}</span></Link>)}
  </section>
  <div className="grid items-start gap-4 lg:grid-cols-2">
   <section className="card !p-4 sm:!p-5">
    <PanelTitle title="Próximas tarefas" href="/projetos" label="Abrir quadro"/>
    {tasks.error?<Message>Não foi possível carregar as tarefas.</Message>:tasks.data?.length?<div className="divide-y divide-line">
     {(tasks.data as Task[]).map(t=><Link key={t.id} href={'/projetos/tarefas/'+t.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0 hover:text-lime">
      <ClipboardCheck className="h-4 w-4 shrink-0 text-muted"/><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{taskDisplayTitle(t.task_number,taskProjectClientName(t.projects),t.title)}</span><span className="mt-1 block text-[11px] text-muted">{TASK_STATUS[t.status]?.label??t.status}</span></span><span className={'shrink-0 text-xs '+(t.due_on&&t.due_on<today?'text-danger':'text-muted')}>{t.due_on?dateBR(t.due_on):'Sem prazo'}</span>
     </Link>)}
    </div>:<Message>Nenhuma tarefa aberta.</Message>}
   </section>
   {crm&&<section className="card !p-4 sm:!p-5"><PanelTitle title="Leads recentes" href="/crm" label="Abrir CRM"/>
    {leads.error?<Message>Não foi possível consultar os leads.</Message>:leads.data?.length?<div className="divide-y divide-line">{(leads.data as Lead[]).map(l=><Link key={l.id} href={'/crm/'+l.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0 hover:text-lime"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-lime/15 text-xs font-semibold">{l.name?.slice(0,1).toUpperCase()||'L'}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{l.name}</span><span className="block truncate text-xs text-muted">{l.company||'Contato do CRM'}</span></span><ArrowRight className="h-4 w-4 text-muted"/></Link>)}</div>:<Message>Nenhum lead cadastrado.</Message>}
   </section>}
   {finance&&<section className="card !p-4 sm:!p-5"><PanelTitle title="Meta do mês" href="/metas" label="Acompanhar"/>
    {goal.error||financial.error?<Message>Meta temporariamente indisponível.</Message>:target>0?<><div className="flex items-center justify-between gap-2"><span className="text-2xl font-semibold">{percent===null?'—':percent+'%'}</span><TrendingUp className="h-5 w-5 text-lime"/></div><div className="my-3 h-2 rounded-full bg-subtle"><div className="h-2 rounded-full bg-lime" style={{width:Math.min(percent??0,100)+'%'}}/></div><p className="text-xs text-muted">{percent===null?'—':money(actual)} de {money(target)} · {basis}</p></>:<Message>Nenhuma meta definida para o mês.</Message>}
   </section>}
   {(marketing||traffic)&&<section className="card !p-4 sm:!p-5"><h2 className="mb-3 text-base font-semibold">Marketing e campanhas</h2><div className="divide-y divide-line">
    {marketing&&<Link href="/marketing?brand=muvens&tab=overview" className="flex items-center gap-2 py-3 text-sm font-medium"><TrendingUp className="h-4 w-4 text-muted"/>Resultados de marketing<ArrowRight className="ml-auto h-4 w-4 text-muted"/></Link>}
    {traffic&&<Link href="/trafego?brand=muvens" className="flex items-center gap-2 py-3 text-sm font-medium"><Megaphone className="h-4 w-4 text-muted"/>Tráfego pago<ArrowRight className="ml-auto h-4 w-4 text-muted"/></Link>}
    {marketing&&<Link href="/marketing?brand=muvens&tab=schedule" className="flex items-center gap-2 py-3 text-sm font-medium"><CalendarDays className="h-4 w-4 text-muted"/>Agendamento<ArrowRight className="ml-auto h-4 w-4 text-muted"/></Link>}
   </div></section>}
  </div>
  <div className="flex justify-end"><Link href="/dashboard/analitico" className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-fg">Indicadores detalhados<ArrowRight className="h-4 w-4"/></Link></div>
 </main>;
}
