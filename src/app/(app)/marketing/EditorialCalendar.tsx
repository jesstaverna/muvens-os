import Link from 'next/link';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { InstagramBrand } from '@/lib/instagram/connection';

// Explicit existing plan mapping prevents internal plans from leaking between brands.
// Future multi-plan support should use a persisted brand_id relation and RLS.
const plans: Partial<Record<InstagramBrand, string>> = { muvens: 'faa64499-52e2-44fd-9688-83a06a34b23a' };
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
          <div className="inline-flex flex-wrap items-center gap-2 align-middle"><span className="text-sm text-muted">{dayLabel(a.planned_on!)}{time ? ' · ' + time : ''}</span><span className="badge">{a.format ?? 'Conteúdo'}</span><span className="badge">{a.status}</span></div>
          <h4 className="mt-2 font-semibold">{a.title}</h4><p className="mt-1 text-xs text-muted">{a.channel ?? 'Canal não informado'} · Abrir briefing completo</p>
        </summary>
        <div className="mt-4 border-t border-line pt-4"><p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{a.description ?? 'Briefing não informado.'}</p>{a.cta && <p className="mt-4 text-sm font-medium">CTA: {a.cta}</p>}{a.destination_url && <p className="mt-2 break-all text-xs text-muted">Destino: {a.destination_url}</p>}</div>
      </details>;
    })}</div>
    {filtered.length === 0 && <section className="card text-sm text-muted">Nenhum conteúdo com data neste plano.</section>}
  </section>;
}
