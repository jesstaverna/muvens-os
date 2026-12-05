import Link from 'next/link';
import { personName } from '@/lib/people';
import { requireModule } from '@/lib/session';
import { PageHeader, Stat, Empty, Field } from '@/components/ui';
import { FilterPanel } from '@/components/FilterPanel';
import { ChevronDown, Search, SlidersHorizontal } from 'lucide-react';
import { taskCode } from '@/lib/projects/task-label';
import { PRIMARY_PROJECT_VIEWS, ADVANCED_PROJECT_VIEWS, availableProjectViews, projectViewHref, normalizeTaskSearch, PROJECT_LIST_PAGE_SIZE, projectListPage, projectListPageHref, type ProjectView } from '@/lib/projects/view-navigation';
import { SubmitButton } from '@/components/SubmitButton';
import { TaskBoard, type KTask } from './TaskBoard';
import { productionLinks, productionTags } from '@/lib/projects/production-links';
import { CalendarView, TimelineView } from '@/components/BoardViews';
import { AREAS, lateness, type BoardTask } from '@/lib/projects/board';
import { ProjectPeopleCard } from '@/components/ProjectPeopleCard';
import { loadProjectPeople } from '@/lib/projects/people-data';
import { projectsByPerson } from '@/lib/projects/people';
import { createPlan, saveBoardSettings, saveRate } from './actions';
import { PRIORITY, PROJECT_STATUS, TASK_STATUS, fmtMinutes, todayBR } from '@/lib/domain';
import { dateBR, money } from '@/lib/format';
import { LinkButton } from '@/components/LinkButton';

export const metadata = { title: 'Tarefas' };
type SP = { by?: string; d?: string; view?: string; client?: string; project?: string; me?: string; m?: string; q?: string; status?: string; priority?: string; assignee?: string; page?: string };
const one = <T,>(v: T | T[] | null | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function Projetos({ searchParams }: { searchParams: Promise<SP> }) {
  const { supabase, profile } = await requireModule('projetos');
  const sp = await searchParams;
  const views = availableProjectViews(profile.role);
  const requestedView = sp.view as ProjectView | undefined;
  const view: ProjectView = requestedView && views.includes(requestedView) ? requestedView : 'kanban';
  const q = normalizeTaskSearch(sp.q);
  const status = sp.status && sp.status !== 'cancelada' && Object.hasOwn(TASK_STATUS,sp.status) ? sp.status : '';
  const priority = sp.priority && Object.hasOwn(PRIORITY,sp.priority) ? sp.priority : '';
  const hasFilters = Boolean(q || sp.client || sp.project || sp.me || sp.assignee || status || priority);
  const listPage=projectListPage(sp.page);
  const listOffset=(listPage-1)*PROJECT_LIST_PAGE_SIZE;
  const advanced = ADVANCED_PROJECT_VIEWS.filter(item=>views.includes(item.key));
  const advancedActive = advanced.find(item=>item.key===view);
  const today = todayBR();
  const canWrite = ['admin', 'comercial', 'designer', 'trafego'].includes(profile.role);
  const canPlan = profile.role === 'admin' || profile.role === 'comercial';

  const [{ data: clients }, { data: projects }, { data: staff }] = await Promise.all([
    supabase.from('clients').select('id, name').order('name'),
    supabase.from('projects').select('id, name, status, due_on, client_id, clients(name), owner:profiles!projects_owner_id_fkey(full_name, email)').order('created_at', { ascending: false }),
    supabase.from('profiles').select('id, full_name, email').eq('active',true).in('role',['admin','comercial','designer','trafego']).order('full_name'),
  ]);

  let tq = supabase.from('tasks').select('id, title, status, priority, due_on, starts_on, review_due_on, changes_due_on, area, category, origin, out_of_scope, task_number, project_id, assignee_id, assignee:profiles!tasks_assignee_id_fkey(full_name, email), co:task_assignees(who:profiles(full_name, email)), tc:task_contacts(c:client_contacts(name, role_title)), projects!inner(name, client_id, clients(name)), task_links(kind,label,url,from_client,created_at), time_entries(minutes)',view==='lista'?{count:'exact'}:{}).neq('status', 'cancelada').order('due_on', { ascending: true, nullsFirst: false }).order('id',{ascending:true});
  if (sp.project && /^[0-9a-f-]{36}$/.test(sp.project)) tq = tq.eq('project_id', sp.project);
  if(status) tq=tq.eq('status',status);
  if(priority) tq=tq.eq('priority',priority);
  if(q) tq=tq.ilike('title','%'+q.replace(/[%_\\]/g,'')+'%');
  if (sp.client && /^[0-9a-f-]{36}$/.test(sp.client)) tq = tq.eq('projects.client_id', sp.client);
  const assigneeFilter = sp.me ? profile.id : (sp.assignee??'');
  if (assigneeFilter && /^[0-9a-f-]{36}$/.test(assigneeFilter)) {
    const {data:co}=await supabase.from('task_assignees').select('task_id').eq('user_id',assigneeFilter);
    const ids=(co??[]).map(row=>row.task_id);
    tq=ids.length?tq.or(`assignee_id.eq.${assigneeFilter},id.in.(${ids.join(',')})`):tq.eq('assignee_id',assigneeFilter);
  }
  // Lista: paginação server-side; Kanban/Calendário mantêm o conjunto completo já usado.
  const taskQuery=view==='lista'?tq.range(listOffset,listOffset+PROJECT_LIST_PAGE_SIZE-1):tq.limit(1000);
  const { data: tasksRaw, count: totalTasks } = view === 'projetos' || view === 'entregaveis' || view === 'rentabilidade' || view === 'avisos' || view === 'metricas' || view === 'pessoas' ? { data: [] as never[], count:null } : await taskQuery;

  const { data: waits } = (tasksRaw ?? []).length ? await supabase.from('task_client_wait').select('task_id, client_wait_days').in('task_id', (tasksRaw ?? []).map((t: any) => t.id)) : { data: [] as { task_id: string; client_wait_days: number }[] };
  const waitOf = new Map((waits ?? []).map((w) => [w.task_id, Number(w.client_wait_days)]));
  // Etiquetas são uma consulta auxiliar; falhas da migração não apagam o quadro.
  // Lotes de 120 IDs evitam URLs com mais de mil UUIDs.
  const idsForTags=(tasksRaw??[]).map((task:any)=>task.id as string);
  const batches=Array.from({length:Math.ceil(idsForTags.length/120)},(_,i)=>idsForTags.slice(i*120,(i+1)*120));
  const tagResults=await Promise.all(batches.map(ids=>supabase.from('task_tag_assignments')
    .select('task_id,tag:workspace_tags(id,name,color)').in('task_id',ids)));
  const tagsOf=new Map<string,{id:string;name:string;color:string}[]>();
  for(const result of tagResults)for(const row of result.data??[]){
    const tag=one(row.tag) as {id:string;name:string;color:string}|null;
    if(!tag)continue;
    tagsOf.set(row.task_id,[...(tagsOf.get(row.task_id)??[]),tag]);
  }
  // Contagem das etapas por tarefa para oferecer progresso real no Kanban.
  const checklistIds=(tasksRaw??[]).map((task:any)=>task.id as string);
  const checklistBatches=Array.from({length:Math.ceil(checklistIds.length/120)},(_,i)=>checklistIds.slice(i*120,(i+1)*120));
  const checklistRows=await Promise.all(checklistBatches.map(ids=>supabase.from('task_checklist_items').select('task_id,done').in('task_id',ids)));
  const checklistOf=new Map<string,{total:number;done:number}>();
  for(const result of checklistRows)for(const item of result.data??[]){
    const count=checklistOf.get(item.task_id)??{total:0,done:0};
    count.total+=1;
    if(item.done)count.done+=1;
    checklistOf.set(item.task_id,count);
  }
  // Consulta auxiliar: mantém o quadro legível durante a implantação da nova coluna.
  const stageProbe=await supabase.from('tasks').select('id,production_stage').limit(0);
  const productionReady=!stageProbe.error;
  const stageRows=productionReady?await Promise.all(batches.map(ids=>supabase.from('tasks').select('id,production_stage').in('id',ids))):[];
  const stageOf=new Map<string,string|null>();
  for(const result of stageRows)for(const row of result.data??[])stageOf.set(row.id,row.production_stage);
  const tasks: KTask[] = (tasksRaw ?? []).map((t: any) => ({ client_wait_days: waitOf.get(t.id) ?? 0, checklistTotal:checklistOf.get(t.id)?.total??0, checklistDone:checklistOf.get(t.id)?.done??0,
    id: t.id, title: t.title, tags:productionTags(one(t.projects)?.client_id,tagsOf.get(t.id)??[]), productionLinks:productionLinks(t.task_links??[]), loggedMinutes:(t.time_entries??[]).reduce((sum:number,e:{minutes:number})=>sum+e.minutes,0), task_number: t.task_number, status: t.status, priority: t.priority, due_on: t.due_on, starts_on: t.starts_on, review_due_on: t.review_due_on, changes_due_on: t.changes_due_on, area: t.area, category:t.category, productionStage:stageOf.get(t.id)??null, origin: t.origin, project_id: t.project_id, assignee: (one(t.assignee) ? personName(one(t.assignee)) : null), contacts: (t.tc ?? []).map((x: any) => ({ name: one(x.c)?.name, role: one(x.c)?.role_title ?? null })).filter((c: any) => c.name), assignees: (t.co ?? []).map((c: any) => personName(one(c.who), '')).filter(Boolean),
    client: one(one(t.projects)?.clients)?.name ?? null, project: one(t.projects)?.name ?? null, out_of_scope: t.out_of_scope,
    late: lateness({ status: t.status, due_on: t.due_on, review_due_on: t.review_due_on, changes_due_on: t.changes_due_on, client_wait_days: waitOf.get(t.id) ?? 0 }, today).late,
  }));

  const boardTasks: BoardTask[] = tasks.map((t) => ({ id: t.id, title: t.title, status: t.status, area: t.area, starts_on: t.starts_on, due_on: t.due_on, review_due_on: t.review_due_on, changes_due_on: t.changes_due_on, project_id: t.project_id, project: `${t.client ?? ''} · ${t.project ?? ''}`, assignee: t.assignee, assignees: t.assignees, contacts: t.contacts, links: 0, comments: 0, client_wait_days: t.client_wait_days }));
  const href = (target:ProjectView)=>projectViewHref(target,{...sp,q,status,priority});
  const late = tasks.filter((t) => t.late).length;

  return (
    <>
      <PageHeader title="Tarefas" subtitle="Central de produção de todos os clientes."
        actions={canWrite ? <>{['admin', 'comercial'].includes(profile.role) && <LinkButton href="/portal/visualizar" className="btn">Ver como o cliente</LinkButton>}{view==='projetos'&&<LinkButton href="/projetos/novo" className="btn">Novo projeto</LinkButton>}<LinkButton href="/projetos/tarefas/nova?mode=monthly" className="btn">Planejamento mensal</LinkButton><LinkButton href="/projetos/tarefas/nova" className="btn btn-primary">Nova tarefa</LinkButton></> : undefined} />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
        <nav aria-label="Visualizações principais de tarefas" className="flex flex-wrap items-center gap-1">
          {PRIMARY_PROJECT_VIEWS.map(item=><Link key={item.key} href={href(item.key)}
            aria-current={view===item.key?'page':undefined}
            className={'inline-flex items-center rounded-xl px-4 py-2.5 text-[13px] font-semibold transition-colors '+
              (view===item.key?'bg-lime text-black':'text-muted hover:bg-subtle hover:text-fg')}>
            {item.label}
          </Link>)}
        </nav>
        <details className="group relative">
          <summary className={'flex min-w-0 cursor-pointer list-none items-center gap-2 rounded-xl border px-3 py-2.5 text-[12px] font-semibold transition-colors '+
            (advancedActive?'border-lime/50 bg-lime/10 text-fg':'border-line text-muted hover:bg-subtle hover:text-fg')}>
            {advancedActive?advancedActive.label:'Mais visualizações'}
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden/>
          </summary>
          <div className="absolute right-0 z-30 mt-2 w-[min(280px,85vw)] rounded-2xl border border-line bg-surface p-1.5 shadow-2xl">
            <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted">Outras formas de acompanhar</p>
            {advanced.map(item=><Link key={item.key} href={href(item.key)}
              aria-current={view===item.key?'page':undefined}
              className={'flex items-center justify-between rounded-lg px-3 py-2.5 text-[12px] transition-colors '+
                (view===item.key?'bg-lime/15 font-semibold text-fg':'text-muted hover:bg-subtle hover:text-fg')}>
              {item.label}{view===item.key&&<span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden/>}
            </Link>)}
          </div>
        </details>
      </div>

      {(view === 'kanban' || view === 'lista' || view === 'timeline' || view === 'calendario') && (
        <>
          <FilterPanel ariaLabel="Filtrar tarefas" className="space-y-3">
            <input type="hidden" name="view" value={view}/>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-[190px] flex-[2_1_230px] sm:max-w-[380px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden/>
                <input name="q" type="search" maxLength={80} defaultValue={q}
                  aria-label="Buscar tarefas pelo título" placeholder="Buscar tarefas pelo título..."
                  className="input !w-full !py-2.5 !pl-9 !text-[13px]"/>
              </label>
              <select name="client" defaultValue={sp.client??''} className="input min-w-[150px] flex-[1_1_165px] !py-2.5 !text-[13px]" aria-label="Filtrar cliente">
                <option value="">Todos os clientes</option>
                {clients?.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select name="project" defaultValue={sp.project??''} className="input min-w-[170px] flex-[1_1_190px] !py-2.5 !text-[13px]" aria-label="Filtrar projeto">
                <option value="">Todos os projetos</option>
                {projects?.filter(p=>!sp.client||p.client_id===sp.client).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select name="assignee" defaultValue={sp.assignee??''} className="input min-w-[150px] flex-[1_1_170px] !py-2.5 !text-[13px]" aria-label="Filtrar responsável">
                <option value="">Qualquer responsável</option>
                {staff?.map(p=><option key={p.id} value={p.id}>{personName(p)}</option>)}
              </select>
              <button className="btn btn-primary !py-2.5 !text-xs">Aplicar</button>
              {hasFilters&&<Link href={projectViewHref(view,{})} className="inline-flex items-center px-2 py-2 text-xs text-muted underline underline-offset-4 hover:text-fg">
                Limpar filtros
              </Link>}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
              <label className="flex items-center gap-2 text-xs text-muted">
                <input type="checkbox" name="me" value="1" defaultChecked={!!sp.me}/> Só minhas tarefas <span className="sr-only">(substitui o filtro de responsável)</span>
              </label>
              <details className="group w-full sm:w-auto" open={(status||priority)?true:undefined}>
                <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-muted hover:bg-subtle hover:text-fg">
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden/>
                  Etapa e prioridade {(status||priority)?'· filtrado':''}
                  <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" aria-hidden/>
                </summary>
                <div className="mt-2 flex flex-wrap gap-2">
                  <select name="status" defaultValue={status} className="input !w-auto min-w-[160px] !py-2 !text-xs" aria-label="Filtrar etapa">
                    <option value="">Todas as etapas</option>
                    {Object.entries(TASK_STATUS).filter(([key])=>key!=='cancelada').map(([key,item])=>
                      <option key={key} value={key}>{item.label}</option>)}
                  </select>
                  <select name="priority" defaultValue={priority} className="input !w-auto min-w-[160px] !py-2 !text-xs" aria-label="Filtrar prioridade">
                    <option value="">Todas as prioridades</option>
                    {Object.entries(PRIORITY).map(([key,item])=><option key={key} value={key}>{item.label}</option>)}
                  </select>
                </div>
              </details>
              <p className="text-[11px] tabular-nums text-muted">
                {view==='lista'?(totalTasks??tasks.length):tasks.length} {(view==='lista'?(totalTasks??tasks.length):tasks.length)===1?'tarefa':'tarefas'}
                {late>0&&<span className="ml-2 font-semibold text-danger">· {late} {view==='lista'?'em atraso nesta página':'em atraso'}</span>}
                {view!=='lista'&&tasks.length===1000&&<span className="ml-2 text-warn">· Limite de 1.000; refine os filtros</span>}
              </p>
            </div>
          </FilterPanel>
          {!tasks.length ? <Empty title={hasFilters?'Nenhuma tarefa encontrada':'Nenhuma tarefa'} text={hasFilters?'Experimente limpar os filtros ou pesquisar outro termo.':'Crie um projeto para o cliente e adicione tarefas. Ao assinar um contrato, o projeto de onboarding é criado automaticamente.'} action={canWrite ? <LinkButton href="/projetos/tarefas/nova" className="btn btn-primary">Nova tarefa</LinkButton> : undefined} />
            : view === 'kanban' ? <TaskBoard tasks={tasks} canWrite={canWrite} productionReady={productionReady} /> : view === 'timeline' ? <TimelineView tasks={boardTasks} today={today} hrefFor={(id) => `/projetos/tarefas/${id}`} /> : view === 'calendario' ? <CalendarView tasks={boardTasks} today={today} hrefFor={(id) => `/projetos/tarefas/${id}`} /> : (
              <div className="card overflow-x-auto !p-0"><table className="w-full"><thead><tr className="border-b border-line"><th className="th">Tarefa</th><th className="th">Cliente / projeto</th><th className="th">Responsável</th><th className="th">Prazo</th><th className="th">Prioridade</th><th className="th">Status</th></tr></thead>
                <tbody>{tasks.map((t) => (<tr key={t.id} className="border-b border-line last:border-0 hover:bg-subtle/60"><td className="td"><Link className="font-medium hover:underline" href={`/projetos/tarefas/${t.id}`}>{taskCode(t.task_number)&&<span className="mr-2 font-mono text-[11px] font-medium text-muted">{taskCode(t.task_number)}</span>}{t.title}</Link>{t.out_of_scope && <span className="ml-2 badge border-amber-500/40 text-warn">fora do escopo</span>}</td>
                  <td className="td text-muted">{t.client}<div className="text-xs">{t.project}</div></td><td className="td">{[...new Set([...(t.assignee ? [t.assignee] : []), ...t.assignees])].join(', ') || '—'}</td><td className={`td whitespace-nowrap ${t.late ? 'font-medium text-danger' : ''}`}>{dateBR(t.due_on)}</td>
                  <td className={`td ${PRIORITY[t.priority].tone}`}>{PRIORITY[t.priority].label}</td><td className="td"><span className={`badge ${TASK_STATUS[t.status].tone}`}>{TASK_STATUS[t.status].label}</span></td></tr>))}</tbody></table></div>)}
          {view==='lista'&&(totalTasks??0)>PROJECT_LIST_PAGE_SIZE&&<nav aria-label="Páginas da lista de tarefas"
            className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-xs">
            <span className="tabular-nums text-muted">
              {listOffset+1}–{Math.min(listOffset+tasks.length,totalTasks??0)} de {totalTasks} tarefas
            </span>
            <div className="flex items-center gap-2">
              {listPage>1
                ?<Link href={projectListPageHref({...sp,q,status,priority},listPage-1)}
                  className="btn btn-sm">Anterior</Link>
                :<span className="btn btn-sm cursor-not-allowed opacity-40" aria-disabled="true">Anterior</span>}
              <span className="px-1 font-medium tabular-nums">Página {listPage}</span>
              {listPage*PROJECT_LIST_PAGE_SIZE<(totalTasks??0)
                ?<Link href={projectListPageHref({...sp,q,status,priority},listPage+1)}
                  className="btn btn-sm">Próxima</Link>
                :<span className="btn btn-sm cursor-not-allowed opacity-40" aria-disabled="true">Próxima</span>}
            </div>
          </nav>}
        </>)}

      {view === 'projetos' && (!projects?.length ? <Empty title="Nenhum projeto" action={canWrite ? <LinkButton href="/projetos/novo" className="btn btn-primary">Novo projeto</LinkButton> : undefined} /> : (
        <div className="space-y-8">{[...new Set(projects.map((p) => p.client_id))].map((cid) => {
          const list = projects.filter((p) => p.client_id === cid); const cname = one(list[0].clients)?.name;
          return (<section key={cid}><h2 className="mb-3 text-base font-semibold"><Link href={`/clientes/${cid}`} className="hover:underline">{cname}</Link></h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{list.map((p) => (<Link key={p.id} href={`/projetos/${p.id}`} className="card block !p-5 transition hover:bg-subtle/60"><div className="font-medium">{p.name}</div>
              <div className="mt-1 text-xs text-muted">{PROJECT_STATUS[p.status]}{p.due_on ? ` · prazo ${dateBR(p.due_on)}` : ''}</div><div className="mt-3 text-xs text-muted">{personName(one(p.owner), 'Sem responsável')}</div></Link>))}</div></section>);
        })}</div>))}

      {view === 'entregaveis' && <Entregaveis supabase={supabase} clients={clients ?? []} projects={projects ?? []} canPlan={canPlan} />}
      {view === 'rentabilidade' && <Rentabilidade supabase={supabase} />}
      {view === 'avisos' && <Avisos supabase={supabase} />}
      {view === 'pessoas' && <Pessoas supabase={supabase} clients={clients ?? []} clientId={sp.client && /^[0-9a-f-]{36}$/.test(sp.client) ? sp.client : null} by={sp.by === 'pessoa' ? 'pessoa' : 'projeto'} />}
      {view === 'metricas' && <Metricas supabase={supabase} clients={clients ?? []} clientId={sp.client && /^[0-9a-f-]{36}$/.test(sp.client) ? sp.client : null} days={['7', '30', '90', '365'].includes(sp.d ?? '') ? Number(sp.d) : 30} />}
    </>
  );
}

async function Entregaveis({ supabase, clients, projects, canPlan }: { supabase: Awaited<ReturnType<typeof requireModule>>['supabase']; clients: { id: string; name: string }[]; projects: { id: string; name: string }[]; canPlan: boolean }) {
  const { data } = await supabase.from('deliverable_progress').select('*').order('period_month', { ascending: false }).limit(200);
  const names = new Map(clients.map((c) => [c.id, c.name]));
  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <div className="space-y-4 xl:col-span-2">
        {!data?.length ? <Empty title="Nenhum entregável contratado" text="Cadastre, por exemplo, “12 posts de Instagram” para um cliente em um mês. As tarefas ligadas a ele mostram o andamento e o que passar da quantidade vira “fora do escopo”." /> :
          data.map((d) => (
            <div key={d.id} className="card"><div className="flex flex-wrap items-baseline justify-between gap-2"><div><div className="font-medium">{d.name}</div><div className="text-xs text-muted">{names.get(d.client_id)} · {String(d.period_month).slice(5, 7)}/{String(d.period_month).slice(0, 4)}</div></div><div className="text-sm"><b>{d.entregues}</b> de {d.quantity} entregues</div></div>
              <div className="mt-4 grid grid-cols-5 gap-2 text-center text-xs">{[['Iniciados', d.iniciados], ['Produzidos', d.produzidos], ['Enviados', d.enviados], ['Aprovados', d.aprovados], ['Entregues', d.entregues]].map(([l, v]) => (
                <div key={String(l)} className="rounded-xl bg-subtle p-2.5"><div className="text-lg font-semibold">{v}<span className="text-xs font-normal text-muted">/{d.quantity}</span></div><div className="text-muted">{l}</div></div>))}</div>
              {d.fora_escopo > 0 && <p className="mt-3 rounded-lg bg-amber-500/15 p-2.5 text-xs text-warn">{d.fora_escopo} tarefa(s) fora do escopo contratado — orçar à parte.</p>}</div>))}
      </div>
      {canPlan ? (
        <form action={createPlan} className="card h-fit space-y-4"><h2 className="text-base font-semibold">Novo entregável contratado</h2>
          <Field label="Cliente"><select name="client_id" required className="input"><option value="">Selecione…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Projeto (opcional)"><select name="project_id" className="input"><option value="">—</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <Field label="Entregável"><input name="name" required placeholder="Posts de Instagram" className="input" /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Mês"><input type="month" name="period_month" required className="input" /></Field><Field label="Quantidade"><input type="number" name="quantity" min={1} required className="input" /></Field></div>
          <SubmitButton>Salvar</SubmitButton></form>) : <p className="text-sm text-muted">Somente administrador ou comercial define entregáveis contratados.</p>}
    </div>);
}

async function Rentabilidade({ supabase }: { supabase: Awaited<ReturnType<typeof requireModule>>['supabase'] }) {
  const today = todayBR(); const from = `${today.slice(0, 7)}-01`;
  const [{ data: rows }, { data: people }, { data: rates }] = await Promise.all([
    supabase.rpc('client_profitability', { p_from: from, p_to: today }),
    supabase.from('profiles').select('id, full_name, email').in('role', ['admin', 'comercial', 'designer', 'trafego']).eq('active', true).order('full_name'),
    supabase.from('staff_rates').select('user_id, hourly_cost'),
  ]);
  const rate = new Map(rates?.map((r) => [r.user_id, Number(r.hourly_cost)]));
  const noRate = (rows ?? []).reduce((a: number, r: any) => a + Number(r.minutes_without_rate), 0);
  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <div className="space-y-4 xl:col-span-2">
        <p className="text-sm text-muted">Mês atual ({dateBR(from)} a {dateBR(today)}): receita recebida − horas apontadas × custo/hora. Não inclui impostos, ferramentas nem outros custos.</p>
        {noRate > 0 && <p className="rounded-xl bg-amber-500/15 p-3 text-sm text-warn">{fmtMinutes(noRate)} de horas sem custo/hora definido — a margem está superestimada.</p>}
        {!rows?.length ? <Empty title="Sem dados no mês" text="Aparecem clientes com recebimentos ou horas apontadas no período." /> : (
          <div className="card overflow-x-auto !p-0"><table className="w-full"><thead><tr className="border-b border-line"><th className="th">Cliente</th><th className="th">Recebido</th><th className="th">Horas</th><th className="th">Custo de equipe</th><th className="th">Margem</th></tr></thead>
            <tbody>{rows.map((r: any) => (<tr key={r.client_id} className="border-b border-line last:border-0"><td className="td font-medium">{r.client_name}</td><td className="td">{money(r.received)}</td><td className="td">{fmtMinutes(Number(r.minutes))}</td><td className="td">{money(r.labor_cost)}</td><td className={`td font-medium ${Number(r.margin) < 0 ? 'text-danger' : ''}`}>{money(r.margin)}</td></tr>))}</tbody></table></div>)}
      </div>
      <div className="card h-fit"><h2 className="mb-4 text-base font-semibold">Custo por hora da equipe</h2>
        <div className="space-y-3">{people?.map((p) => (<form key={p.id} action={saveRate} className="flex items-end gap-2"><input type="hidden" name="user_id" value={p.id} /><div className="flex-1"><span className="label">{personName(p)}</span><input name="hourly_cost" inputMode="decimal" defaultValue={rate.has(p.id) ? String(rate.get(p.id)).replace('.', ',') : ''} placeholder="R$/hora" className="input" aria-label={`Custo por hora de ${personName(p)}`} /></div><SubmitButton className="btn btn-sm" pendingText="…">Salvar</SubmitButton></form>))}</div></div>
    </div>);
}

async function Avisos({ supabase }: { supabase: Awaited<ReturnType<typeof requireModule>>['supabase'] }) {
  const [{ data: b }, { data: o }] = await Promise.all([supabase.from('board_settings').select('*').eq('id', 1).maybeSingle(), supabase.from('outreach_settings').select('sender_name, sender_email, alert_to, weekly_digest_to').eq('id', 1).maybeSingle()]);
  const ready = !!(o?.sender_name && o?.sender_email); const to = o?.alert_to || o?.weekly_digest_to;
  return (
    <form action={saveBoardSettings} className="card max-w-2xl space-y-6">
      <div><h2 className="text-base font-semibold">Prazos padrão</h2><p className="mt-1 text-sm text-muted">Sugeridos automaticamente (e editáveis em cada tarefa):</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2"><Field label="Dias para o cliente devolver a revisão" hint="Contados a partir do envio para aprovação."><input type="number" name="review_days" min={1} max={30} defaultValue={b?.review_days ?? 3} className="input" /></Field>
          <Field label="Dias para a equipe entregar as alterações" hint="Contados a partir do pedido de ajustes."><input type="number" name="changes_days" min={1} max={30} defaultValue={b?.changes_days ?? 2} className="input" /></Field></div></div>
      <div><h2 className="text-base font-semibold">Avisos de atraso por e-mail</h2><p className="mt-1 text-sm text-muted">Enviados uma vez por dia (11h), no máximo a cada 3 dias por tarefa. Só avisam tarefas com data vencida.</p>
        {!ready && <p className="mt-3 rounded-xl bg-amber-500/10 p-3 text-sm text-warn">Configure o remetente em Prospecção › Configurações de envio para os e-mails saírem.</p>}
        <label className="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" name="late_email_team" defaultChecked={!!b?.late_email_team} className="mt-1" /><span><b>Avisar a equipe</b> — resumo para {to ? <b>{to}</b> : 'o destinatário dos alertas (defina em Prospecção › Configurações de envio)'} e um e-mail para cada responsável com as tarefas dele.</span></label>
        <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" name="late_email_client" defaultChecked={!!b?.late_email_client} className="mt-1" /><span><b>Lembrar o cliente</b> — e-mail aos usuários do portal quando uma aprovação ou o envio de conteúdo passou do prazo combinado.</span></label></div>
      <SubmitButton>Salvar</SubmitButton>
    </form>
  );
}

type Metrics = {
  created: number; completed: number; on_time_pct: number | null; on_time_raw_pct: number | null; avg_lead_days: number | null; avg_team_days: number | null; avg_client_days: number | null; avg_rounds: number | null;
  reviews: { total: number; avg_days: number | null; within_pct: number | null; limit_days: number }; late_now: { team: number; client: number };
  late_list: { id: string; title: string; client: string; project: string; side: 'equipe' | 'cliente'; days: number; assignee: string | null; status: string; wait_days: number }[];
  by_assignee: { name: string; completed: number; on_time_pct: number | null; avg_lead_days: number | null; late_now: number }[];
  by_area: { area: string; completed: number; on_time_pct: number | null; avg_lead_days: number | null; avg_client_days: number | null }[];
  by_client: { client: string; completed: number; on_time_pct: number | null; avg_client_days: number | null; late_team: number; late_client: number }[];
};
const P = (v: number | null | undefined) => (v == null ? '—' : `${String(v).replace('.', ',')}%`);
const D = (v: number | null | undefined) => (v == null ? '—' : `${String(v).replace('.', ',')} d`);

async function Metricas({ supabase, clients, clientId, days }: { supabase: Awaited<ReturnType<typeof requireModule>>['supabase']; clients: { id: string; name: string }[]; clientId: string | null; days: number }) {
  const to = todayBR(); const from = new Date(Date.parse(to) - days * 86_400_000).toISOString().slice(0, 10);
  const { data, error } = await supabase.rpc('board_metrics', { p_from: from, p_to: to, p_client: clientId });
  const m = data as Metrics | null;
  return (
    <>
      <form method="get" className="mb-6 flex flex-wrap items-end gap-2"><input type="hidden" name="view" value="metricas" />
        <select name="d" defaultValue={String(days)} className="input w-48" aria-label="Período"><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="365">Últimos 12 meses</option></select>
        <select name="client" defaultValue={clientId ?? ''} className="input w-56" aria-label="Cliente"><option value="">Todos os clientes</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <button className="btn btn-dark">Filtrar</button></form>
      {error || !m ? <Empty title="Métricas indisponíveis" text="Rode a atualização R_prazos_e_metricas.sql no Supabase." /> : (
        <div className="space-y-8">
          <p className="text-sm text-muted">Período: {dateBR(from)} a {dateBR(to)} · entregas contadas pela data de <b>entrega final</b>. O relógio da equipe <b>para</b> enquanto a demanda está com o cliente (aguardando conteúdo ou aprovação): atraso do cliente não conta contra a equipe.</p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Entregas no período" value={m.completed} hint={`${m.created} demandas criadas`} />
            <Stat label="Entregues no prazo" value={P(m.on_time_pct)} tone={m.on_time_pct != null && m.on_time_pct < 70 ? 'danger' : 'lime'} hint={`Sem descontar a espera do cliente: ${P(m.on_time_raw_pct)}`} />
            <Stat label="Tempo médio até a entrega" value={D(m.avg_lead_days)} hint={`Equipe ${D(m.avg_team_days)} · com o cliente ${D(m.avg_client_days)}`} />
            <Stat label="Rodadas de ajuste (média)" value={m.avg_rounds ?? '—'} hint="Quantas vezes a peça voltou para ajustes" />
            <Stat label="Atrasadas — equipe" value={m.late_now.team} tone={m.late_now.team ? 'danger' : undefined} hint="Agora, já descontando a espera do cliente" />
            <Stat label="Atrasadas — cliente" value={m.late_now.client} tone={m.late_now.client ? 'danger' : undefined} hint="Aprovação ou conteúdo fora do prazo combinado" />
            <Stat label="Revisão devolvida pelo cliente" value={D(m.reviews.avg_days)} hint={`${P(m.reviews.within_pct)} em até ${m.reviews.limit_days} dias (${m.reviews.total} revisões)`} />
          </div>

          <section><h2 className="mb-3 text-base font-semibold">Atrasos agora</h2>
            {!m.late_list.length ? <div className="card text-sm text-muted">Nenhuma demanda atrasada. 🎉</div> : (
              <div className="card overflow-x-auto !p-0"><table className="w-full"><thead><tr className="border-b border-line"><th className="th">Demanda</th><th className="th">Cliente</th><th className="th">Com quem está</th><th className="th">Atraso</th><th className="th">Responsável</th></tr></thead>
                <tbody>{m.late_list.map((l) => (<tr key={l.id} className="border-b border-line last:border-0 hover:bg-subtle/60"><td className="td"><Link className="font-medium hover:underline" href={`/projetos/tarefas/${l.id}`}>{l.title}</Link><div className="text-xs text-muted">{l.project}</div></td><td className="td text-muted">{l.client}</td>
                  <td className="td"><span className={`badge ${l.side === 'cliente' ? 'bg-amber-500/15 text-warn' : 'bg-danger/10 text-danger'}`}>{l.side === 'cliente' ? 'Cliente' : 'Equipe'}</span>{l.wait_days > 0 && l.side === 'equipe' && <div className="mt-1 text-xs text-muted">+{l.wait_days}d de espera do cliente já descontados</div>}</td>
                  <td className="td font-medium text-danger">{l.days} {l.days === 1 ? 'dia' : 'dias'}</td><td className="td">{l.assignee ?? '—'}</td></tr>))}</tbody></table></div>)}</section>

          <div className="grid gap-6 xl:grid-cols-2">
            <section><h2 className="mb-3 text-base font-semibold">Por responsável</h2><div className="card overflow-x-auto !p-0"><table className="w-full"><thead><tr className="border-b border-line"><th className="th">Pessoa</th><th className="th">Entregas</th><th className="th">No prazo</th><th className="th">Tempo médio</th><th className="th">Atrasadas</th></tr></thead>
              <tbody>{m.by_assignee.map((r) => (<tr key={r.name} className="border-b border-line last:border-0"><td className="td">{r.name}</td><td className="td">{r.completed}</td><td className="td">{P(r.on_time_pct)}</td><td className="td">{D(r.avg_lead_days)}</td><td className={`td ${r.late_now ? 'font-medium text-danger' : ''}`}>{r.late_now}</td></tr>))}{!m.by_assignee.length && <tr><td className="td text-muted" colSpan={5}>Sem dados no período.</td></tr>}</tbody></table></div></section>
            <section><h2 className="mb-3 text-base font-semibold">Por área</h2><div className="card overflow-x-auto !p-0"><table className="w-full"><thead><tr className="border-b border-line"><th className="th">Área</th><th className="th">Entregas</th><th className="th">No prazo</th><th className="th">Tempo médio</th><th className="th">Espera do cliente</th></tr></thead>
              <tbody>{m.by_area.map((r) => (<tr key={r.area} className="border-b border-line last:border-0"><td className="td">{AREAS[r.area] ?? r.area}</td><td className="td">{r.completed}</td><td className="td">{P(r.on_time_pct)}</td><td className="td">{D(r.avg_lead_days)}</td><td className="td">{D(r.avg_client_days)}</td></tr>))}{!m.by_area.length && <tr><td className="td text-muted" colSpan={5}>Sem dados no período.</td></tr>}</tbody></table></div></section>
          </div>
          {!clientId && <section><h2 className="mb-3 text-base font-semibold">Por cliente</h2><div className="card overflow-x-auto !p-0"><table className="w-full"><thead><tr className="border-b border-line"><th className="th">Cliente</th><th className="th">Entregas</th><th className="th">No prazo</th><th className="th">Espera média do cliente</th><th className="th">Atrasadas (equipe)</th><th className="th">Atrasadas (cliente)</th></tr></thead>
            <tbody>{m.by_client.map((r) => (<tr key={r.client} className="border-b border-line last:border-0"><td className="td">{r.client}</td><td className="td">{r.completed}</td><td className="td">{P(r.on_time_pct)}</td><td className="td">{D(r.avg_client_days)}</td><td className={`td ${r.late_team ? 'font-medium text-danger' : ''}`}>{r.late_team}</td><td className={`td ${r.late_client ? 'font-medium text-warn' : ''}`}>{r.late_client}</td></tr>))}{!m.by_client.length && <tr><td className="td text-muted" colSpan={6}>Sem dados no período.</td></tr>}</tbody></table></div></section>}
        </div>)}
    </>
  );
}

async function Pessoas({ supabase, clients, clientId, by }: { supabase: Awaited<ReturnType<typeof requireModule>>['supabase']; clients: { id: string; name: string }[]; clientId: string | null; by: 'projeto' | 'pessoa' }) {
  const rows = await loadProjectPeople(supabase, { clientId: clientId ?? undefined });
  const people = projectsByPerson(rows);
  const q = (b: string) => `/projetos?view=pessoas&by=${b}${clientId ? `&client=${clientId}` : ''}`;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <nav aria-label="Agrupar por" className="flex gap-1 rounded-xl bg-subtle p-1"><Link href={q('projeto')} className={`rounded-lg px-3 py-1.5 text-sm ${by === 'projeto' ? 'bg-surface font-medium shadow-sm' : 'text-muted hover:text-fg'}`}>Por projeto</Link><Link href={q('pessoa')} className={`rounded-lg px-3 py-1.5 text-sm ${by === 'pessoa' ? 'bg-surface font-medium shadow-sm' : 'text-muted hover:text-fg'}`}>Por pessoa da equipe</Link></nav>
        <form method="get" className="flex items-end gap-2"><input type="hidden" name="view" value="pessoas" /><input type="hidden" name="by" value={by} />
          <select name="client" defaultValue={clientId ?? ''} className="input w-56" aria-label="Cliente"><option value="">Todos os clientes</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="btn btn-dark">Filtrar</button></form>
      </div>
      {!rows.length ? <Empty title="Nenhum projeto" text="Crie um projeto para ver quem participa dele." /> : by === 'projeto' ? (
        <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">{rows.map((r) => <ProjectPeopleCard key={r.project.id} data={r} showTitle />)}</div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">{people.map((p) => (
          <section key={p.id} className="card"><h2 className="mb-1 text-base font-semibold">{p.name}</h2><p className="mb-4 text-xs text-muted">{p.projects.length} {p.projects.length === 1 ? 'projeto' : 'projetos'} · {p.projects.reduce((a, x) => a + x.open, 0)} tarefas abertas</p>
            <ul className="space-y-2 text-sm">{p.projects.map((x) => (<li key={x.id} className="flex items-start justify-between gap-2"><span className="min-w-0"><Link href={`/projetos/${x.id}`} className="block truncate hover:underline">{x.name}</Link><span className="block truncate text-xs text-muted">{x.client}</span></span><span className="shrink-0 text-right text-xs text-muted">{x.role}{x.tasks > 0 ? ` · ${x.open}/${x.tasks}` : ''}</span></li>))}</ul></section>))}
          {!people.length && <Empty title="Ninguém atribuído ainda" text="Defina responsáveis nas tarefas para ver a distribuição." />}</div>)}
    </>
  );
}
