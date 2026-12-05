import { isDiag } from './DiagTag';

export type FormOrigin = 'quote' | 'sites' | 'diagnostico' | 'gmn' | 'meta_gmn';
export const FORM_ORIGIN_LABELS: Record<FormOrigin, string> = {
  quote: 'LP CRIAÇÃO DE SITES', sites: 'LP SITE CONTABILIDADE', diagnostico: 'DIAGNÓSTICO SITE', gmn: 'LP GOOGLE MEU NEGÓCIO', meta_gmn: 'META ADS – GOOGLE MEU NEGÓCIO',
};
export function formOrigin(interest?: string | null, notes?: string | null, stored?: string | null, formName?: string | null): FormOrigin | null {
  if (stored === 'sites' || stored === 'diagnostico' || stored === 'gmn' || stored === 'meta_gmn') return stored;
  if (formName === 'LP Criação de Sites' || /^origem formulario:\s*LP Criação de Sites\s*$/im.test(notes ?? '')) return 'quote';
  if (stored === 'other') return null;
  if (/^origem formulario:\s*LP Sites\s*$/im.test(notes ?? '')) return 'sites';
  if (isDiag(interest)) return 'diagnostico';
  return null;
}

export function FormOriginTag({ origin }: { origin: FormOrigin | null | undefined }) {
  if (!origin) return null;
  const tone = (origin === 'sites' || origin === 'quote') ? 'bg-lime text-black' : origin === 'gmn' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200' : origin === 'meta_gmn' ? 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-950 dark:text-fuchsia-200' : 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200';
  return <span title="Origem da captação" className={`inline-flex max-w-full items-center rounded-full px-2 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide ${tone}`}>{FORM_ORIGIN_LABELS[origin]}</span>;
}
