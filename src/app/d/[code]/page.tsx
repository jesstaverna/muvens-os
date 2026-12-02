import { notFound } from 'next/navigation';
import { createAnonClient } from '@/lib/supabase/anon';
import { reportPrefix } from '@/lib/prospecting/short-report';
import { PublicReport } from '@/app/diagnostico/[token]/PublicReport';

export const metadata = { title: 'Diagnóstico de presença digital', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function ShortReport({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ p?: string }> }) {
  const { code } = await params;
  const { p: preview } = await searchParams;
  const prefix = reportPrefix(code);
  if (!prefix) notFound();
  const { data, error } = await createAnonClient().rpc('public_short_prospect_report', { p_prefix: prefix, p_preview: preview === '1' });
  if (error) throw new Error('Não foi possível resolver o diagnóstico.');
  if (!data) notFound();
  return <PublicReport data={data} />;
}
