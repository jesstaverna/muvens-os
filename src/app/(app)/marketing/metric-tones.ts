/** Paleta semântica de métricas da Central de Marketing.
 * Tons suaves: destaque na faixa, no rótulo e no ícone; números permanecem legíveis.
 * Não representam sucesso/erro ou comparação entre resultados.
 */
export const METRIC_TONES = {
  alcance: {
    accent: 'bg-sky-400',
    icon: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
    title: 'text-sky-700 dark:text-sky-300',
    bar: 'bg-sky-500',
  },
  interacoes: {
    accent: 'bg-violet-400',
    icon: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
    title: 'text-violet-700 dark:text-violet-300',
    bar: 'bg-violet-500',
  },
  seguidores: {
    accent: 'bg-lime-400',
    icon: 'bg-lime-500/10 text-lime-700 dark:text-lime-300',
    title: 'text-lime-700 dark:text-lime-300',
    bar: 'bg-lime-500',
  },
  publicacoes: {
    accent: 'bg-pink-400',
    icon: 'bg-pink-500/10 text-pink-700 dark:text-pink-300',
    title: 'text-pink-700 dark:text-pink-300',
    bar: 'bg-pink-500',
  },
  investimento: {
    accent: 'bg-amber-400',
    icon: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
    title: 'text-amber-700 dark:text-amber-300',
    bar: 'bg-amber-500',
  },
  leads: {
    accent: 'bg-lime-400',
    icon: 'bg-lime-500/10 text-lime-700 dark:text-lime-300',
    title: 'text-lime-700 dark:text-lime-300',
    bar: 'bg-lime-500',
  },
  cpl: {
    accent: 'bg-rose-400',
    icon: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
    title: 'text-rose-700 dark:text-rose-300',
    bar: 'bg-rose-500',
  },
  cliques: {
    accent: 'bg-teal-400',
    icon: 'bg-teal-500/10 text-teal-700 dark:text-teal-300',
    title: 'text-teal-700 dark:text-teal-300',
    bar: 'bg-teal-500',
  },
} as const;
export type MetricTone = keyof typeof METRIC_TONES;
