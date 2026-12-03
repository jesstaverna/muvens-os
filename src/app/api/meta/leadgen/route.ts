import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { appUrl } from '@/lib/app-url';
import { intakeLead } from '@/lib/leads/intake';
import { fetchFormName, fetchGraphLead, formInScope, leadgenChanges, metaLeadToRaw, validSignature } from '@/lib/meta/lead-ads';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Verificação do webhook (assinatura do app na Meta): devolve hub.challenge se o token de verificação conferir. */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams, expected = process.env.META_LEADGEN_VERIFY_TOKEN;
  if (expected && p.get('hub.mode') === 'subscribe' && p.get('hub.verify_token') === expected && p.get('hub.challenge')) {
    return new NextResponse(p.get('hub.challenge'), { status: 200, headers: { 'content-type': 'text/plain' } });
  }
  return NextResponse.json({ error: 'forbidden' }, { status: 403 });
}

/**
 * Recebe eventos "leadgen" da Meta, busca o lead na Graph API (token só no servidor) e grava no CRM com campos próprios.
 * Dedupe: meta_lead_events.leadgen_id + índice único leads.meta_lead_id. Status 500 só em falha transitória, para a Meta reenviar.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.META_APP_SECRET, token = process.env.META_LEADS_PAGE_ACCESS_TOKEN;
  if (!secret || !token) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get('x-hub-signature-256'), secret)) return NextResponse.json({ error: 'invalid_signature' }, { status: 401 });
  let body: unknown; try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: 'invalid_json' }, { status: 400 }); }

  const db = createAdminClient(), base = appUrl() || new URL(req.url).origin;
  let transient = false; const results: Record<string, unknown>[] = [];
  for (const ev of leadgenChanges(body).slice(0, 25)) {
    // Fora do escopo (outros formulários da página) é ignorado sem gravar nada.
    const names = new Map<string, string | null>();
    if (ev.formId && !names.has(ev.formId)) names.set(ev.formId, process.env.META_GMN_FORM_IDS ? null : await fetchFormName(ev.formId, token));
    const formName = ev.formId ? names.get(ev.formId) ?? null : null;
    if (!formInScope(ev.formId, formName)) { results.push({ leadgen_id: ev.leadgenId, skipped: 'form_out_of_scope' }); continue; }

    const { data: prev } = await db.from('meta_lead_events').select('id, status, attempts').eq('leadgen_id', ev.leadgenId).maybeSingle();
    if (prev && (prev.status === 'processado' || prev.status === 'duplicado')) { results.push({ leadgen_id: ev.leadgenId, duplicate: true }); continue; }
    if (prev) await db.from('meta_lead_events').update({ attempts: prev.attempts + 1 }).eq('id', prev.id);
    else await db.from('meta_lead_events').insert({ leadgen_id: ev.leadgenId, page_id: ev.pageId, form_id: ev.formId });
    const mark = (status: string, extra: Record<string, unknown> = {}) => db.from('meta_lead_events').update({ status, processed_at: new Date().toISOString(), ...extra }).eq('leadgen_id', ev.leadgenId);

    const g = await fetchGraphLead(ev.leadgenId, token);
    if (!g.ok) { await mark('erro', { error: `Graph API ${g.status}` }); transient = transient || g.status === 0 || g.status >= 500 || g.status === 429; results.push({ leadgen_id: ev.leadgenId, error: 'graph' }); continue; }
    const rawLead = metaLeadToRaw(g.lead, { formName });
    if (!rawLead) { await mark('erro', { error: 'lead sem id válido' }); results.push({ leadgen_id: ev.leadgenId, error: 'invalid' }); continue; }
    try {
      const r = await intakeLead(db, rawLead, base);
      if (!r.ok) { await mark('erro', { error: (r.error ?? 'falha').slice(0, 300) }); transient = true; results.push({ leadgen_id: ev.leadgenId, error: 'intake' }); continue; }
      await mark(r.duplicate ? 'duplicado' : 'processado', { lead_id: r.leadId ?? null, error: null });
      results.push({ leadgen_id: ev.leadgenId, ok: true, duplicate: !!r.duplicate, lead_id: r.leadId ?? null });
    } catch (e) { await mark('erro', { error: (e instanceof Error ? e.message : 'falha').slice(0, 300) }); transient = true; results.push({ leadgen_id: ev.leadgenId, error: 'exception' }); }
  }
  return NextResponse.json({ results }, { status: transient ? 500 : 200 });
}
