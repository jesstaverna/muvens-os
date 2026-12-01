import { isDiag } from './DiagTag';

export type FormOrigin = 'sites' | 'diagnostico';
export function formOrigin(interest?: string | null, notes?: string | null, stored?: string | null): FormOrigin | null {
  if (stored === 'sites' || stored === 'diagnostico') return stored;
  if (stored === 'other') return null;
  if (/^origem formulario:\s*LP Sites\s*$/im.test(notes ?? '')) return 'sites';
  if (isDiag(interest)) return 'diagnostico';
  return null;
}

export function FormOriginTag({ origin }: { origin: FormOrigin | null | undefined }) {
  if (!origin) return null;
  const sites = origin === 'sites';
  return <span title="Origem da captação" className={`inline-flex max-w-full items-center rounded-full px-2 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide ${sites ? 'bg-lime text-black' : 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200'}`}>{sites ? 'LP SITE CONTABILIDADE' : 'DIAGNÓSTICO SITE'}</span>;
}
