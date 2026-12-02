import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

/** Canal oficial de atendimento a titulares e contato jurídico (definido pela Muvens para o Branding do Google Cloud). */
export const LEGAL_CONTACT_EMAIL = 'contato@guriadodesign.com.br';
export const LEGAL_UPDATED_AT = '2 de dezembro de 2026';
export const SITE_URL = 'https://os.muvensagencia.com.br';

export interface LegalCompany { name: string; document: string | null; address: string | null; email: string }

/** Dados da empresa cadastrados em Prospecção > Configurações de envio. Nada é inventado: sem cadastro, só o nome comercial aparece. */
export async function getLegalCompany(): Promise<LegalCompany> {
  let s: { company_legal_name: string | null; company_document: string | null; company_address: string | null } | null = null;
  try { s = (await createAdminClient().from('outreach_settings').select('company_legal_name, company_document, company_address').eq('id', 1).maybeSingle()).data; } catch { /* sem configuração */ }
  return { name: s?.company_legal_name || 'Muvens Agência', document: s?.company_document || null, address: s?.company_address || null, email: LEGAL_CONTACT_EMAIL };
}
