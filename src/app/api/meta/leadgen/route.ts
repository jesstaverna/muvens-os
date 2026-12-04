import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { appUrl } from '@/lib/app-url';
import { processMetaLead } from '@/lib/meta/lead-sync';
import { fetchFormName, formInScope, leadgenChanges, validSignature } from '@/lib/meta/lead-ads';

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
  let transient=false;const results:Record<string,unknown>[]=[];const names=new Map<string,string|null>();
  for(const ev of leadgenChanges(body)){
    if(!ev.formId){results.push({skipped:'missing_form_id'});continue;}
    if(ev.pageId&&ev.pageId!=='126146367252882'){results.push({skipped:'page_out_of_scope'});continue;}
    if(!names.has(ev.formId))names.set(ev.formId,await fetchFormName(ev.formId,token));
    const formName=names.get(ev.formId)??null;
    if(!formInScope(ev.formId,formName)){
      if(!formName&&!process.env.META_GMN_FORM_IDS)transient=true;
      results.push({skipped:'form_out_of_scope'});continue;
    }
    const r=await processMetaLead(db,{...ev,formId:ev.formId},token,base,formName);
    if(!r.ok)transient=true;
    results.push(r.ok?{ok:true,duplicate:r.duplicate}:{error:r.error});
  }
  return NextResponse.json({results},{status:transient?500:200});
}
