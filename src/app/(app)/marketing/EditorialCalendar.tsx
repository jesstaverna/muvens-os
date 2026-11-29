import Link from 'next/link';
import { ChevronLeft, ChevronRight, CalendarDays, List, Columns3, Clapperboard, Copy, Image as ImageIcon } from 'lucide-react';
import { calendarMonth, shiftCalendarMonth, calendarDays, brasiliaMonth } from '@/lib/editorial-calendar';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { InstagramBrand } from '@/lib/instagram/connection';
import { EDITORIAL_PLAN_IDS, EDITORIAL_STATES, editorialStatus } from '@/lib/editorial';
import { saveEditorial, moveEditorial } from './editorial-actions';
import { Field } from '@/components/ui';
import { SubmitButton } from '@/components/SubmitButton';
import { EditorialBriefingTabs, EditorialProgress } from './EditorialBriefingTabs';

// Explicit existing plan mapping prevents internal plans from leaking between brands.
// Future multi-plan support should use a persisted brand_id relation and RLS.
const plans: Partial<Record<InstagramBrand, string>> = EDITORIAL_PLAN_IDS;
type Activity = { id: string; title: string; channel: string | null; format: string | null; status: string; planned_on: string | null; description: string | null; cta: string | null; destination_url: string | null };

function monthLabel(key: string) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(key + '-01T12:00:00Z'));
}
function dayLabel(key: string) {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', weekday: 'short', timeZone: 'UTC' }).format(new Date(key + 'T12:00:00Z'));
}
export async function EditorialCalendar({ supabase, brand, month, view, selected, format, status }: { supabase: SupabaseClient; brand: InstagramBrand; month?: string; view?: string; selected?: string; format?: string; status?: string }) {
  const planId = plans[brand];
  if (!planId) return <section className="card"><h3 className="font-semibold">Nenhum planejamento vinculado</h3><p className="mt-2 text-sm text-muted">A Guria do Design ainda não possui um plano vinculado a este calendário. Os conteúdos da Muvens não serão exibidos aqui.</p></section>;
  const { data: plan, error: planError } = await supabase.from('marketing_plans').select('id,title').eq('id', planId).eq('scope', 'interno').is('client_id', null).maybeSingle();
  if (planError || !plan) return <section className="card text-sm text-muted">Não foi possível acessar o planejamento vinculado neste ambiente.</section>;
  const { data, error } = await supabase.from('marketing_activities').select('id,title,channel,format,status,planned_on,description,cta,destination_url').eq('plan_id', planId).eq('kind', 'conteudo').not('planned_on', 'is', null).order('planned_on').order('id');
  if (error) return <section className="card text-sm text-muted">Não foi possível carregar os conteúdos.</section>;
  const activities = (data ?? []) as Activity[];
  const today=brasiliaMonth();
  const current=month&&calendarMonth(month)?month:today;
  const monthItems=activities.filter(a=>a.planned_on?.startsWith(current));
  const formats=[...new Set(activities.map(a=>a.format).filter((v):v is string=>!!v))];
  const statuses=[...new Set(activities.map(a=>a.status))];
  const filtered=monthItems.filter(a=>(!format||a.format===format)&&(!status||a.status===status));
  const listView=view==='list';
  const kanbanView=view==='kanban';
  const currentView=kanbanView?'kanban':listView?'list':'month';
  const columns=[...EDITORIAL_STATES.map(s=>s.value as string), ...statuses.filter(s=>!EDITORIAL_STATES.some(e=>e.value===s))];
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
      <div className="grid grid-cols-7">{calendarDays(current).map((day,i)=><div key={day??'empty-'+i} className={'min-h-[110px] min-w-0 border-b border-r border-line p-1.5 '+(!day?'bg-subtle/60':'bg-surface')}>{day&&<><span className="text-xs font-medium text-muted">{Number(day.slice(-2))}</span><div className="mt-1 space-y-1">{filtered.filter(a=>a.planned_on===day).map(a=>{const Icon=/reels|video|vídeo/i.test(a.format??'')?Clapperboard:/carrossel/i.test(a.format??'')?Copy:ImageIcon;return <Link key={a.id} href={href(current,'month',a.id)+'#editorial-detail'} className={'block rounded-lg border p-1.5 text-xs '+(a.id===selected?'border-fg':'border-line')+' '+editorialStatus(a.status).tone}><span className="flex items-center gap-1"><Icon className="h-3 w-3 shrink-0"/><span className="truncate">{a.format??'Post'}</span></span><span className="mt-1 line-clamp-2 font-medium">{a.title}</span><span className="mt-1 block text-[10px]">{a.description?.match(/Horário Brasília:\s*(\d{2}:\d{2})/)?.[1]??'—'} · {editorialStatus(a.status).label}</span></Link>})}</div></>}</div>)}</div>
    </div></div>}
    {kanbanView&&<div className="mb-4 overflow-x-auto pb-3" aria-label="Kanban editorial">
      <div className="flex min-w-max gap-3">
        {columns.filter(c=>!status||c===status).map(c=>{
          const items=filtered.filter(a=>a.status===c);
          const stage=editorialStatus(c);
          return <section key={c} className="w-[280px] shrink-0 rounded-xl border border-line bg-subtle/50 p-3">
            <div className="mb-3 flex items-center justify-between gap-2"><h4 className="rounded-md px-2 py-1 text-sm font-semibold">{stage.label}</h4><span className={'rounded px-2 py-1 text-xs tabular-nums '+stage.tone}>{items.length}</span></div>
            <div className="space-y-2">{items.map(a=>{
              const Icon=/reels|video|vídeo/i.test(a.format??'')?Clapperboard:/carrossel/i.test(a.format??'')?Copy:ImageIcon;
              const time=a.description?.match(/Horário Brasília:\s*(\d{2}:\d{2})/)?.[1];
              return <article key={a.id} className={'rounded-lg border bg-surface p-3 '+(selected===a.id?'border-fg':'border-line')}>
                <Link href={href(current,'kanban',a.id)+'#editorial-detail'} className="block min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted"><Icon className="h-4 w-4 shrink-0"/><span>{a.format??'Conteúdo'}</span><span className="ml-auto">{dayLabel(a.planned_on!)}{time?' · '+time:''}</span></div>
                  <h5 className="mt-2 break-words text-sm font-semibold">{a.title}</h5>
                  <p className="mt-2 text-xs text-muted">Abrir briefing</p>
                </Link>
                <EditorialProgress description={a.description}/>
                {EDITORIAL_STATES.some(e=>e.value===a.status)&&<form action={moveEditorial.bind(null,a.id)} className="mt-3 flex items-center gap-1 border-t border-line pt-2">
                  <input type="hidden" name="month" value={current}/><input type="hidden" name="format" value={format??''}/><input type="hidden" name="filterStatus" value={status??''}/>
                  <select aria-label={'Mover '+a.title+' para etapa'} name="status" defaultValue={a.status} className="input min-w-0 flex-1 !py-1.5 text-xs">{EDITORIAL_STATES.map(e=><option key={e.value} value={e.value}>{e.label}</option>)}</select>
                  <SubmitButton className="btn btn-sm" icon={false}>Mover</SubmitButton>
                </form>}
              </article>
            })}{items.length===0&&<p className="rounded-lg border border-dashed border-line p-4 text-center text-xs text-muted">Nenhum conteúdo</p>}</div>
          </section>;
        })}
      </div>
    </div>}
    {!listView&&!active&&filtered.length>0&&<p className="mb-4 text-sm text-muted">Selecione um conteúdo para abrir o briefing, editar ou anexar mídias.</p>}
    <div id="editorial-detail" className="scroll-mt-6 space-y-3">{detailItems.map(a => {
      const time = a.description?.match(/Horário Brasília:\s*(\d{2}:\d{2})/)?.[1];
      return <details className="card" key={a.id} open={!listView || undefined}>
        <summary className="cursor-pointer">
          <div className="inline-flex flex-wrap items-center gap-2 align-middle"><span className="text-sm text-muted">{dayLabel(a.planned_on!)}{time ? ' · ' + time : ''}</span><span className="badge">{a.format ?? 'Conteúdo'}</span><span className={`badge ${editorialStatus(a.status).tone}`}>{editorialStatus(a.status).label}</span></div>
          <h4 className="mt-2 font-semibold">{a.title}</h4><p className="mt-1 text-xs text-muted">{a.channel ?? 'Canal não informado'} · Abrir briefing completo</p><EditorialProgress description={a.description}/>
        </summary>
        <EditorialBriefingTabs description={a.description} cta={a.cta} destination={a.destination_url} activityId={a.id}/>
        {EDITORIAL_STATES.some(s => s.value === a.status) && <details className="mt-5 rounded-xl border border-line p-4"><summary className="cursor-pointer text-sm font-semibold">Editar conteúdo e situação</summary>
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
