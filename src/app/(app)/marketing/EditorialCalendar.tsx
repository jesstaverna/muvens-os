import Link from 'next/link';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { InstagramBrand } from '@/lib/instagram/connection';
import { EDITORIAL_PLAN_IDS, EDITORIAL_STATES, editorialStatus } from '@/lib/editorial';
import { saveEditorial } from './editorial-actions';
import { Field } from '@/components/ui';
import { SubmitButton } from '@/components/SubmitButton';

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
export async function EditorialCalendar({ supabase, brand, month }: { supabase: SupabaseClient; brand: InstagramBrand; month?: string }) {
  const planId = plans[brand];
  if (!planId) return <section className="card"><h3 className="font-semibold">Nenhum planejamento vinculado</h3><p className="mt-2 text-sm text-muted">A Guria do Design ainda não possui um plano vinculado a este calendário. Os conteúdos da Muvens não serão exibidos aqui.</p></section>;
  const { data: plan, error: planError } = await supabase.from('marketing_plans').select('id,title').eq('id', planId).eq('scope', 'interno').is('client_id', null).maybeSingle();
  if (planError || !plan) return <section className="card text-sm text-muted">Não foi possível acessar o planejamento vinculado neste ambiente.</section>;
  const { data, error } = await supabase.from('marketing_activities').select('id,title,channel,format,status,planned_on,description,cta,destination_url').eq('plan_id', planId).eq('kind', 'conteudo').not('planned_on', 'is', null).order('planned_on').order('id');
  if (error) return <section className="card text-sm text-muted">Não foi possível carregar os conteúdos.</section>;
  const activities = (data ?? []) as Activity[];
  const months = [...new Set(activities.map(a => a.planned_on!.slice(0, 7)))];
  const current = month && months.includes(month) ? month : months[0];
  const filtered = activities.filter(a => a.planned_on?.startsWith(current ?? 'none'));
  return <section>
    <div className="card mb-4"><h3 className="font-semibold">{plan.title}</h3><p className="mt-1 text-sm text-muted">{activities.length} conteúdos planejados · horário de Brasília · publicação automática desativada</p>
      <div className="mt-4 flex flex-wrap gap-2">{months.map(m => <Link key={m} aria-current={m === current ? 'true' : undefined} className={'rounded-lg border px-3 py-2 text-sm capitalize ' + (m === current ? 'bg-lime text-black border-transparent' : 'border-line text-muted')} href={'/marketing?brand=' + brand + '&tab=calendar&month=' + m}>{monthLabel(m)}</Link>)}</div>
    </div>
    <div className="space-y-3">{filtered.map(a => {
      const time = a.description?.match(/Horário Brasília:\s*(\d{2}:\d{2})/)?.[1];
      return <details className="card" key={a.id}>
        <summary className="cursor-pointer">
          <div className="inline-flex flex-wrap items-center gap-2 align-middle"><span className="text-sm text-muted">{dayLabel(a.planned_on!)}{time ? ' · ' + time : ''}</span><span className="badge">{a.format ?? 'Conteúdo'}</span><span className={`badge ${editorialStatus(a.status).tone}`}>{editorialStatus(a.status).label}</span></div>
          <h4 className="mt-2 font-semibold">{a.title}</h4><p className="mt-1 text-xs text-muted">{a.channel ?? 'Canal não informado'} · Abrir briefing completo</p>
        </summary>
        <div className="mt-4 border-t border-line pt-4"><p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{a.description ?? 'Briefing não informado.'}</p>{a.cta && <p className="mt-4 text-sm font-medium">CTA: {a.cta}</p>}{a.destination_url && <p className="mt-2 break-all text-xs text-muted">Destino: {a.destination_url}</p>}</div>
        <Link href={'/marketing/midias/' + a.id} className="btn btn-sm mt-4">Artes e vídeos</Link>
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
    {filtered.length === 0 && <section className="card text-sm text-muted">Nenhum conteúdo com data neste plano.</section>}
  </section>;
}
