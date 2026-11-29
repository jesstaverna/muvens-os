const tones: Record<string, string> = {
  'novo lead': 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200',
  'primeiro contato': 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200',
  'qualificacao': 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
  'reuniao': 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200',
  'proposta em elaboracao': 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  'proposta enviada': 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200',
  'em negociacao': 'bg-yellow-100 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-200',
};
export function stageTone(name: string, kind?: string) {
  if (kind === 'won') return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200';
  if (kind === 'lost') return 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200';
  return tones[name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()] ?? 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200';
}
export function StageTag({ name, kind }: { name: string; kind?: string }) {
  return <span className={`inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${stageTone(name, kind)}`}>{name}</span>;
}
