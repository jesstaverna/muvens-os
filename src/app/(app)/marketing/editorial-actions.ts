'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireModule, flash } from '@/lib/session';
import { EDITORIAL_PLAN_IDS, EDITORIAL_STATES, validDay, validTime, updateBriefTime } from '@/lib/editorial';

const base = '/marketing?brand=muvens&tab=calendar';
const fields = z.object({
  title: z.string().trim().min(2).max(180),
  planned_on: z.string().refine(validDay),
  time: z.string().refine(v => v === '' || validTime(v)),
  format: z.string().trim().max(80),
  description: z.string().max(60000),
  cta: z.string().trim().max(500),
  destination_url: z.string().trim().max(2000).refine(v => !v || /^https?:\/\//i.test(v)),
  status: z.string().refine(v => EDITORIAL_STATES.some(s => s.value === v)),
});
export async function saveEditorial(id: string, fd: FormData) {
  const { supabase, profile } = await requireModule('marketing');
  if (profile.role !== 'admin') flash(base, 'err', 'Acesso restrito à administração.');
  if (!z.string().uuid().safeParse(id).success) flash(base, 'err', 'Conteúdo inválido.');
  const parsed = fields.safeParse(Object.fromEntries(fd));
  if (!parsed.success) flash(base, 'err', 'Revise os campos, data, horário e situação.');
  const v = parsed.data;
  const { data, error } = await supabase.from('marketing_activities')
    .update({ title: v.title, planned_on: v.planned_on, format: v.format || null, description: updateBriefTime(v.description, v.time), cta: v.cta || null, destination_url: v.destination_url || null, status: v.status })
    .eq('id', id).eq('plan_id', EDITORIAL_PLAN_IDS.muvens).eq('kind', 'conteudo').in('status', EDITORIAL_STATES.map(s => s.value)).select('id').maybeSingle();
  if (error || !data) flash(base, 'err', 'Não foi possível salvar este conteúdo.');
  revalidatePath('/marketing');
  flash(base + '&month=' + v.planned_on.slice(0,7), 'ok', 'Conteúdo atualizado. Nenhuma publicação foi agendada.');
}
