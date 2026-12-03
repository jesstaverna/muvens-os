import Link from 'next/link';
import { ChevronLeft, ChevronRight, CalendarDays, List, Columns3, Clapperboard, Copy, Image as ImageIcon } from 'lucide-react';
import { calendarMonth, shiftCalendarMonth, calendarDays, brasiliaMonth } from '@/lib/editorial-calendar';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { InstagramBrand } from '@/lib/instagram/connection';
import { EDITORIAL_PLAN_IDS, EDITORIAL_STATES, editorialStatus } from '@/lib/editorial';
import { saveEditorial } from './editorial-actions';
import { EditorialKanban } from './EditorialKanban';
import type { ProductionData } from './EditorialProductionLink';
import { Field } from '@/components/ui';
import { SubmitButton } from '@/components/SubmitButton';
import { EditorialBriefingTabs, EditorialProgress } from './EditorialBriefingTabs';
import { EditorialOwnerPicker } from './EditorialOwnerPicker';

// Explicit existing plan mapping prevents internal plans from leaking between brands.
// Future multi-plan support should use a persisted brand_id relation and RLS.
const plans: Partial<Record<InstagramBrand, string>> = EDITORIAL_PLAN_IDS;
type Activity = { id: string; title: string; channel: string | null; format: string | null; status: string; planned_on: string | null; description: string | null; cta: string | null; destination_url: string | null; task_id: string | null; editorial_owner_id: string | null };

function monthLabel(key: string) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(key + '-01T12:00:00Z'));
}
function dayLabel(key: string) {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', weekday: 'short', timeZone: 'UTC' }).format(new Date(key + 'T12:00:00Z'));
}
export async function EditorialCalendar({ supabase, brand, month, view, selected, format, status, canEdit }: { supabase: SupabaseClient; brand: InstagramBrand; month?: string; view?: string; selected?: string; format?: string; status?: string; canEdit: boolean }) {
  const planId = plans[brand];
  if (!planId) return <section className="card"><h3 className="font-semibold">Nenhum planejamento vinculado</h3><p className="mt-2 text-sm text-muted">A Guria do Design ainda não possui um plano vinculado a este calendário. Os conteúdos da Muvens não serão exibidos aqui.</p></section>;
  const { data: plan, error: planError } = await supabase.from('marketing_plans').select('id,title').eq('id', planId).eq('scope', 'interno').is('client_id', null).maybeSingle();
  if (planError || !plan) return <section className="card text-sm text-muted">Não foi possível acessar o planejamento vinculado neste ambiente.</section>;
  const { data, error } = await supabase.from('marketing_activities').select('id,title,channel,format,status,planned_on,description,cta,destination_url,task_id').eq('plan_id', planId).eq('kind', 'conteudo').not('planned_on', 'is', null).order('planned_on').order('id');
  if (error) return <section className="card text-sm text-muted">Não foi possível carregar os conteúdos.</section>;
  // Consulta separada para manter o calendário funcional em previews sem a migração.
  const [{data:assignedRows,error:assignmentError},{data:staffRows}]=await Promise.all([
    supabase.from('marketing_activities').select('id,editorial_owner_id')
      .eq('plan_id',planId).eq('kind','conteudo').not('planned_on','is',null),
    supabase.from('profiles').select('id,full_name')
      .eq('active',true).is('client_id',null)
      .in('role',['admin','comercial','designer','trafego']).order('full_name'),
  ]);
  const assignmentReady=!assignmentError;
  const assignedById=new Map((assignedRows??[]).map(item=>[item.id,item.editorial_owner_id]));
  const people=(staffRows??[]).map(person=>({id:person.id,name:person.full_name||'Equipe'}));
  const nameOf=new Map(people.map(person=>[person.id,person.name]));
  const activities:Activity[]=(data??[]).map(item=>({
    ...item,editorial_owner_id:assignedById.get(item.id)??null,
  }));
  const today=brasiliaMonth();
  const current=month&&calendarMonth(month)?month:today;
  const monthItems=activities.filter(a=>a.planned_on?.startsWith(current));
  const formats=[...new Set(activities.map(a=>a.format).filter((v):v is string=>!!v))];
  const statuses=[...new Set(activities.map(a=>a.status))];
  const listView=view==='list';
  const kanbanView=view==='kanban';
  // No quadro todos os status precisam estar visíveis para receber os cartões arrastados.
  // O filtro de situação permanece somente nas visões Mês e Lista.
  const filtered=monthItems.filter(a=>(!format||a.format===format)&&(kanbanView||!status||a.status===status));
  // O calendário é a fonte de verdade do briefing e da publicação.
  // Produção mantém seu próprio prazo, responsável e fluxo de aprovação.
  let production:ProductionData|null=null;
  if(canEdit&&brand==='muvens'&&kanbanView){
    const MUVENS_CLIENT='7f12f038-a259-4287-b549-5e5e8c7f6ee9';
    const [{data:projectRows},{data:relations}]=await Promise.all([
      supabase.from('projects').select('id,name').eq('client_id',MUVENS_CLIENT)
        .in('status',['planejamento','em_andamento','pausado']).order('name'),
      supabase.from('marketing_activities').select('task_id')
        .eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo')
        .not('task_id','is',null),
    ]);
    const projectIds=(projectRows??[]).map(p=>p.id);
    const {data:taskRows}=projectIds.length
      ?await supabase.from('tasks')
        .select('id,project_id,title,task_number,status,due_on,assignee_id')
        .in('project_id',projectIds).order('created_at',{ascending:false}).limit(400)
      :{data:[]};
    production={
      projects:(projectRows??[]).map(p=>({id:p.id,name:p.name})),
      people,
      tasks:(taskRows??[]).map(t=>({
        id:t.id,project_id:t.project_id,title:t.title,task_number:t.task_number,
        status:t.status,due_on:t.due_on,assignee_id:t.assignee_id
      })),
      linkedTaskIds:(relations??[]).flatMap(row=>row.task_id?[row.task_id]:[]),
    };
  }

  const currentView=kanbanView?'kanban':listView?'list':'month';
  const href=(m:string,v:string=currentView,id?:string)=>{
    const params=new URLSearchParams({brand,tab:'calendar',month:m,view:v});
    if(format)params.set('format',format);if(status)params.set('status',status);if(id)params.set('selected',id);
    return '/marketing?'+params.toString();
  };
  const active=filtered.find(a=>a.id===selected);
  const detailItems=listView?filtered:active?[active]:[];
  return <section>
    <div className="card mb-4 !p-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Calendário editorial</h3><p className="mt-1 text-xs text-muted">{plan.title} · {activities.length} conteúdos no plano</p></div><div className="flex flex-wrap gap-2"><Link className="btn btn-sm" href={href(today)}>Hoje</Link><Link className={'btn btn-sm '+(currentView==='month'?'btn-primary':'')} href={href(current,'month')}><CalendarDays className="h-4 w-4"/>Mês</Link><Link className={'btn btn-sm '+(listView?'btn-primary':'')} href={href(current,'list')}><List className="h-4 w-4"/>Lista</Link><Link className={'btn btn-sm '+(kanbanView?'btn-primary':'')} href={href(current,'kanban')}><Columns3 className="h-4 w-4"/>Kanban</Link></div></div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><Link aria-label="Mês anterior" className="btn btn-sm" href={href(shiftCalendarMonth(current,-1))}><ChevronLeft className="h-4 w-4"/></Link><h4 className="min-w-36 text-center text-lg font-semibold capitalize">{monthLabel(current)}</h4><Link aria-label="Próximo mês" className="btn btn-sm" href={href(shiftCalendarMonth(current,1))}><ChevronRight className="h-4 w-4"/></Link></div><span className="text-xs text-muted">{filtered.length} de {monthItems.length} conteúdos · Brasília</span></div>
      <form method="get" className="mt-4 flex flex-wrap items-center gap-2"><input type="hidden" name="brand" value={brand}/><input type="hidden" name="tab" value="calendar"/><input type="hidden" name="month" value={current}/><input type="hidden" name="view" value={currentView}/><select className="input !w-auto !py-1.5 text-sm" name="format" aria-label="Filtrar formato" defaultValue={format??''}><option value="">Todos os formatos</option>{formats.map(f=><option key={f} value={f}>{f}</option>)}</select><select className="input !w-auto !py-1.5 text-sm" name="status" aria-label="Filtrar situação" defaultValue={status??''}><option value="">Todas as situações</option>{statuses.map(s=><option key={s} value={s}>{editorialStatus(s).label}</option>)}</select><button className="btn btn-sm">Filtrar</button></form>
    </div>
    {currentView==='month'&&<div className="card mb-4 overflow-x-auto !p-0"><div className="min-w-[730px]">
      <div className="grid grid-cols-7 border-b border-line bg-subtle">{['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(d=><div key={d} className="p-2 text-center text-xs font-medium text-muted">{d}</div>)}</div>
      <div className="grid grid-cols-7">{calendarDays(current).map((day,i)=><div key={day??'empty-'+i} className={'min-h-[110px] min-w-0 border-b border-r border-line p-1.5 '+(!day?'bg-subtle/60':'bg-surface')}>{day&&<><span className="text-xs font-medium text-muted">{Number(day.slice(-2))}</span><div className="mt-1 space-y-1">{filtered.filter(a=>a.planned_on===day).map(a=>{const Icon=/reels|video|vídeo/i.test(a.format??'')?Clapperboard:/carrossel/i.test(a.format??'')?Copy:ImageIcon;return <Link key={a.id} href={href(current,'month',a.id)+'#editorial-detail'} className={'block rounded-lg border p-1.5 text-xs '+(a.id===selected?'border-fg':'border-line')+' '+editorialStatus(a.status).tone}><span className="flex items-center gap-1"><Icon className="h-3 w-3 shrink-0"/><span className="truncate">{a.format??'Post'}</span></span><span className="mt-1 line-clamp-2 font-medium">{a.title}</span><span className="mt-1 block text-[10px]">{a.description?.match(/Horário Brasília:\s*(\d{2}:\d{2})/)?.[1]??'—'} · {editorialStatus(a.status).label}</span>
                  <span className="mt-1 block truncate text-[10px]">Resp.: {a.editorial_owner_id?(nameOf.get(a.editorial_owner_id)??'Indisponível'):'Não atribuído'}</span></Link>})}</div></>}</div>)}</div>
    </div></div>}
    {kanbanView&&<EditorialKanban
      initialCards={filtered}
      brand={brand}
      month={current}
      format={format}
      canEdit={canEdit}
      production={production}
      people={people}
      assignmentReady={assignmentReady}
    />}
    {!listView&&!active&&filtered.length>0&&<p className="mb-4 text-sm text-muted">Selecione um conteúdo para abrir o briefing, editar ou anexar mídias.</p>}
    <div id="editorial-detail" className="scroll-mt-6 space-y-3">{detailItems.map(a => {
      const time = a.description?.match(/Horário Brasília:\s*(\d{2}:\d{2})/)?.[1];
      return <details className="card" key={a.id} open={!listView || undefined}>
        <summary className="cursor-pointer">
          <div className="inline-flex flex-wrap items-center gap-2 align-middle"><span className="text-sm text-muted">{dayLabel(a.planned_on!)}{time ? ' · ' + time : ''}</span><span className="badge">{a.format ?? 'Conteúdo'}</span><span className={`badge ${editorialStatus(a.status).tone}`}>{editorialStatus(a.status).label}</span></div>
          <h4 className="mt-2 font-semibold">{a.title}</h4>
          <p className="mt-1 text-xs text-muted">{a.channel ?? 'Canal não informado'} · Responsável: {a.editorial_owner_id?(nameOf.get(a.editorial_owner_id)??'Integrante indisponível'):'Não atribuído'} · Abrir briefing completo</p><EditorialProgress description={a.description}/>
        </summary>
        <EditorialBriefingTabs description={a.description} cta={a.cta} destination={a.destination_url} activityId={a.id}/>
        {brand==='muvens'&&<div className="mt-4 rounded-xl border border-line p-4">
          <EditorialOwnerPicker activityId={a.id} ownerId={a.editorial_owner_id}
            people={people} canEdit={canEdit} available={assignmentReady}/>
        </div>}
        {canEdit && EDITORIAL_STATES.some(s => s.value === a.status) && <details className="mt-5 rounded-xl border border-line p-4"><summary className="cursor-pointer text-sm font-semibold">Editar conteúdo e situação</summary>
          <form action={saveEditorial.bind(null, a.id)} className="mt-4 space-y-4">
            <Field label="Título"><input name="title" className="input" required maxLength={180} defaultValue={a.title}/></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Data prevista"><input type="date" name="planned_on" className="input" required defaultValue={a.planned_on ?? ''}/></Field>
              <Field label="Horário (Brasília)"><input type="time" name="time" className="input" defaultValue={time ?? ''}/></Field>
              <Field label="Formato"><input name="format" className="input" maxLength={80} defaultValue={a.format ?? ''}/></Field>
              <Field label="Etapa de produção"><select name="status" className="input" defaultValue={a.status}>{EDITORIAL_STATES.map(s => <option value={s.value} key={s.value}>{s.label}</option>)}</select></Field>
            </div>
            <Field label="Briefing completo"><textarea name="description" className="input font-mono text-xs leading-relaxed" rows={18} maxLength={60000} defaultValue={a.description ?? ''}/></Field>
            <Field label="CTA / palavra-chave"><input name="cta" className="input" maxLength={500} defaultValue={a.cta ?? ''}/></Field>
            <Field label="URL de destino"><input name="destination_url" type="url" className="input" maxLength={2000} defaultValue={a.destination_url ?? ''}/></Field>
            <p className="text-xs text-muted">A aprovação é interna. Salvar não agenda nem publica no Instagram.</p>
            <SubmitButton>Salvar conteúdo</SubmitButton>
          </form>
        </details>}
      </details>;
    })}</div>
    {filtered.length === 0 && <section className="card text-sm text-muted">Nenhum conteúdo neste mês ou filtro.</section>}
  </section>;
}
