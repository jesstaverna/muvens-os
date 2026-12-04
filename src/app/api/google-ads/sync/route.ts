import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { syncAll } from '@/lib/google-ads/sync';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;
const COOLDOWN_MS = 5 * 60_000; // protege a cota diária da API (Explorer: 2.880 operações/dia)
function cronOk(req: NextRequest) {
  const secret = process.env.CRON_SECRET, got = req.headers.get('authorization') ?? '';
  if (!secret) return false;
  const a = Buffer.from(got), b = Buffer.from('Bearer ' + secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
/** Vercel Cron (diário). */
export async function GET(req: NextRequest) {
  if (!cronOk(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const r = await syncAll('cron');
  return NextResponse.json(r, { status: r.ok ? 200 : 502 });
}
/** Sincronização manual (admin ou gestor de tráfego), com intervalo mínimo entre execuções. */
export async function POST(req: NextRequest) {
  const s = await getSession();
  if (!s || !s.profile.active || !['admin', 'trafego'].includes(s.profile.role)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const { data } = await createAdminClient().from('google_ads_sync_runs').select('started_at').order('started_at', { ascending: false }).limit(1).maybeSingle();
  if (data && Date.now() - Date.parse(data.started_at) < COOLDOWN_MS) return NextResponse.json({ ok: false, error: 'Aguarde alguns minutos antes de sincronizar novamente.' }, { status: 429 });
  const r = await syncAll('manual', s.profile.id);
  return NextResponse.json(r, { status: r.ok ? 200 : 502 });
}
