import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { reportPrefix } from '@/lib/prospecting/short-report';
import DiagnosticoPublico, { metadata } from '@/app/diagnostico/[token]/page';

export { metadata };
export const dynamic = 'force-dynamic';

// The prefix still contains at least 122 random bits for UUIDv4-based tokens.
// Reject collisions; let the existing public report RPC enforce report eligibility.
export default async function ShortReport({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ p?: string }> }) {
  const { code } = await params;
  const prefix = reportPrefix(code);
  if (!prefix) notFound();
  const { data, error } = await createAdminClient().from('prospects').select('report_token').like('report_token', prefix + '%').limit(2);
  if (error) throw new Error('Não foi possível resolver o diagnóstico.');
  if (!data || data.length !== 1 || !/^[a-f0-9]{64}$/.test(data[0].report_token)) notFound();
  return DiagnosticoPublico({ params: Promise.resolve({ token: data[0].report_token }), searchParams });
}
