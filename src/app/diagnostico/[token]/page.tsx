import { notFound } from 'next/navigation';
import { createAnonClient } from '@/lib/supabase/anon';
import { PublicReport } from './PublicReport';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Diagnóstico de presença digital', robots: { index: false, follow: false } };

/** Diagnóstico público (link do e-mail). Mostra só a análise de dados públicos; não expõe contatos. */
export default async function DiagnosticoPublico({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ p?: string }> }) {
  const { token } = await params; const { p: preview } = await searchParams;
  if (!/^[a-f0-9]{64}$/.test(token)) notFound();
  const { data } = await createAnonClient().rpc('public_prospect_report', { p_token: token });
  if (!data) notFound();
  // ?p=1 = pré-visualização feita pela equipe: não conta como visualização do prospecto
  if (preview !== '1') await createAnonClient().rpc('record_report_view', { p_token: token });
  return <PublicReport data={data} />;
}
