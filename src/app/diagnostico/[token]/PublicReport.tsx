import { Landing } from './Landing';
import type { SiteFindings } from '@/lib/prospecting/analysis';
import { dateTimeBR } from '@/lib/format';

export function PublicReport({ data }: { data: unknown }) {
  const r = data as { name: string; category: string | null; website: string | null; rating: number | null; reviews_count: number | null; score: number | null; recommended_service: string | null; analyzed_at: string; site: SiteFindings | null; observations: string[]; prices?: Record<string, { from: number; unit: string }>; from_google?: boolean; has_phone?: boolean; channel_evidence?: unknown; google_details?: { photos_count?: number; has_hours?: boolean } | null };
  return <Landing name={r.name} category={r.category} website={r.website} rating={r.rating} reviews={r.reviews_count} score={r.score} service={r.recommended_service} site={r.site} observations={r.observations} analyzed generatedAt={dateTimeBR(r.analyzed_at)} prices={r.prices} fromGoogle={r.from_google} hasPhone={r.has_phone} googleDetails={r.google_details} channelEvidence={r.channel_evidence} whatsapp={process.env.NEXT_PUBLIC_CONTACT_WHATSAPP} email={process.env.NEXT_PUBLIC_CONTACT_EMAIL} />;
}
