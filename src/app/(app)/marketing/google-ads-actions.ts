'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { flash, getSession } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { revokeAndDisconnect } from '@/lib/google-ads/oauth';

const back = '/trafego?brand=muvens&platform=google';
async function admin() {
  const s = await getSession();
  if (!s || !s.profile.active || s.profile.role !== 'admin') flash(back, 'err', 'Apenas administradores podem alterar a conexão do Google Ads.');
  return s!;
}
export async function disconnectGoogleAds() {
  await admin();
  await revokeAndDisconnect();
  revalidatePath('/marketing');
  revalidatePath('/trafego');
  flash(back, 'ok', 'Google Ads desconectado. Os dados já sincronizados foram mantidos.');
}
const linkSchema = z.object({ account: z.string().uuid(), brand: z.enum(['muvens', 'guria', 'none']) });
export async function linkAccountBrand(fd: FormData) {
  await admin();
  const p = linkSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) flash(back, 'err', 'Dados inválidos.');
  const db = createAdminClient();
  let brandId: string | null = null;
  if (p.data.brand === 'muvens') brandId = '7f12f038-a259-4287-b549-5e5e8c7f6ee9';
  if (p.data.brand === 'guria') { const { data } = await db.from('clients').select('id').ilike('name', '%guria%').limit(1).maybeSingle(); brandId = data?.id ?? null; if (!brandId) flash(back, 'err', 'Cadastro da marca Guria não encontrado em Clientes.'); }
  const { error } = await db.from('google_ads_accounts').update({ brand_id: brandId, updated_at: new Date().toISOString() }).eq('id', p.data.account);
  if (error) flash(back, 'err', 'Não foi possível vincular a conta.');
  revalidatePath('/marketing');
  revalidatePath('/trafego');
  flash(back, 'ok', 'Conta vinculada à marca.');
}
