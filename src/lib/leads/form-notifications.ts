import type { SupabaseClient } from '@supabase/supabase-js';
import type { InboundLead } from './normalize';
import { SITES_SERVICE } from './sites-request';

export function formLeadNotification(lead: InboundLead, leadId: string, userId: string) {
  const sites = lead.interest === SITES_SERVICE || lead.extra.origem_formulario === 'LP Criação de Sites';
  const meta = lead.extra.capture_origin === 'meta_gmn';
  const gmn = (lead.extra.capture_origin === 'gmn' || meta) && lead.interest === 'Google Meu Negócio';
  if (!sites && !gmn && !/diagnóstico gratuito/i.test(lead.interest ?? '')) return null;
  const detail = [lead.company, lead.interest, lead.extra.modalidade, lead.extra.prazo, lead.extra.orcamento, lead.extra.triagem_sugerida, gmn && lead.extra.cidade_uf, gmn && lead.extra.situacao_perfil, lead.source].filter(Boolean).join(' · ');
  return { user_id: userId, audience: null, severity: sites && lead.extra.triagem_sugerida === 'Prioritário' ? 'warning' : 'info', title: `Novo lead ${sites ? 'de sites' : meta ? 'de Google Meu Negócio (Meta Ads)' : gmn ? 'de Google Meu Negócio' : 'de diagnóstico'}: ${lead.name}`, body: detail.slice(0, 500), link: `/crm/${leadId}`, dedupe_key: `inbound-form:${leadId}:${userId}` };
}

export async function notifyNewFormLead(db: SupabaseClient, lead: InboundLead, leadId: string) {
  if (!formLeadNotification(lead, leadId, 'check')) return;
  const { data, error } = await db.from('profiles').select('id').eq('active', true).in('role', ['admin', 'comercial']);
  if (error) throw error;
  const rows = (data ?? []).map(p => formLeadNotification(lead, leadId, p.id)).filter((row): row is NonNullable<typeof row> => row !== null);
  if (!rows.length) return;
  const result = await db.from('notifications').upsert(rows, { onConflict: 'dedupe_key', ignoreDuplicates: true });
  if (result.error) throw result.error;
}
