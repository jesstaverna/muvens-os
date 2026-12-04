'use client';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { DetailOverlay } from '@/components/DetailOverlay';
/** Janela contextual sobre o dashboard (mesmo padrão de Tarefas, Conteúdos e CRM): fundo desfocado, Esc fecha. */
export function GoogleAdsOverlay({ title, subtitle, closeHref, fullHref, children }: { title: string; subtitle?: string; closeHref: string; fullHref: string; children: ReactNode }) {
  const router = useRouter();
  return <DetailOverlay eyebrow="Google Ads · Campanha" title={title} subtitle={subtitle} fullHref={fullHref} onClose={() => router.push(closeHref, { scroll: false })} panelClassName="sm:h-[92dvh] sm:w-[92vw] sm:max-w-[1200px]">{children}</DetailOverlay>;
}
