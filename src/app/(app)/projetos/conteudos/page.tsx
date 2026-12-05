import Link from 'next/link';
import { CalendarDays, FileText, Plus } from 'lucide-react';
import {requireModule} from '@/lib/session';
import {PageHeader,Field} from '@/components/ui';
import {SubmitButton} from '@/components/SubmitButton';
import {calendarMonth,brasiliaMonth,shiftCalendarMonth} from '@/lib/editorial-calendar';
import {EDITORIAL_PLAN_IDS} from '@/lib/editorial';
import {monthlyContentHref} from '@/lib/monthly-editorial';
import {EditorialCalendar} from '../../marketing/EditorialCalendar';
import {createMonthlyTask} from './actions';

export const metadata={title:'Planejamento mensal | Projetos e tarefas'};
type Params={brand?:string;month?:string;view?:string;selected?:string;format?:string;status?:string};

export default async function MonthlyContent({searchParams}:{searchParams:Promise<Params>}){
  const {supabase,profile}=await requireModule('marketing');
  const sp=await searchParams;
  const brand=sp.brand==='guria'?'guria':'muvens';
  const month=sp.month&&calendarMonth(sp.month)?sp.month:brasiliaMonth();
  const label=new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(month+'-01T12:00:00Z'));
  const {data:task,error}=brand==='muvens'?await supabase.from('tasks').select('id,title,status').eq('editorial_plan_id',EDITORIAL_PLAN_IDS.muvens).eq('editorial_month',month+'-01').maybeSingle():{data:null,error:null};
  const [{data:projects},{data:people}]=brand==='muvens'&&!task&&!error?await Promise.all([
    supabase.from('projects').select('id,name').eq('client_id','7f12f038-a259-4287-b549-5e5e8c7f6ee9').in('status',['planejamento','em_andamento','pausado']).order('name'),
    supabase.from('profiles').select('id,full_name,email').eq('active',true).in('role',['admin','comercial','designer','trafego']).order('full_name')
  ]):[{data:[]},{data:[]}];
  return <>
    <PageHeader title="Planejamento mensal" subtitle="Uma tarefa para organizar a estratégia, a produção e os materiais do mês. O calendário mostra quando cada conteúdo vai ao ar."
      actions={<Link href="/projetos" className="btn">← Projetos e tarefas</Link>}/>
    <nav aria-label="Marca do planejamento" className="mb-4 flex flex-wrap gap-2">
      {(['muvens','guria'] as const).map(b=><Link key={b} href={monthlyContentHref({brand:b,month})} aria-current={brand===b?'page':undefined} className={'btn btn-sm '+(brand===b?'btn-primary':'')}>{b==='muvens'?'Muvens Agência':'Guria do Design'}</Link>)}
    </nav>
    {brand==='muvens'&&<section className="card mb-5 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-lime/15"><FileText className="h-5 w-5"/></span>
        <div className="min-w-0 flex-1"><h2 className="font-semibold capitalize">{label}</h2><p className="text-xs text-muted">Tarefa de produção do mês · PC, checklist, materiais de apoio e AF</p></div>
        {task&&<Link className="btn btn-primary" href={'/projetos/tarefas/'+task.id}>Abrir tarefa mensal</Link>}
      </div>
      {error?<p className="text-sm text-warn">A tarefa mensal depende da atualização do banco. Seus conteúdos continuam disponíveis abaixo.</p>:!task&&profile.role==='admin'&&
        (projects?.length?<form action={createMonthlyTask} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input type="hidden" name="month" value={month}/>
          <Field label="Projeto Muvens"><select name="project_id" required className="input">{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <Field label="Responsável"><select name="assignee_id" className="input"><option value="">Sem responsável</option>{people?.map(p=><option key={p.id} value={p.id}>{p.full_name||p.email}</option>)}</select></Field>
          <SubmitButton icon={Plus}>Criar tarefa mensal</SubmitButton>
        </form>:<p className="text-sm text-muted">Cadastre um projeto ativo da Muvens para criar a tarefa mensal. <Link href="/projetos/novo" className="underline">Novo projeto</Link></p>)}
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted"><CalendarDays className="h-4 w-4"/>Use o calendário abaixo para consultar as datas e briefings existentes. Não há um segundo quadro de produção.</div>
    </section>}
    <EditorialCalendar supabase={supabase} brand={brand} month={month} view={sp.view==='list'?'list':'month'} selected={sp.selected} format={sp.format} status={sp.status} canEdit={profile.role==='admin'&&brand==='muvens'}/>
  </>;
}
