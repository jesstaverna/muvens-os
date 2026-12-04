import type { Availability } from '@/lib/google-ads/metrics';
export const nf = (v: number | null, d = 0) => v === null ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
export const money = (v: number | null, currency: string | null = 'BRL') => v === null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: currency ?? 'BRL' });
export const pctf = (v: number | null) => v === null ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
export const STATUS_LABEL: Record<string, string> = { ENABLED: 'Ativa', PAUSED: 'Pausada', REMOVED: 'Removida' };
export const AVAIL_LABEL: Record<Availability, string> = { ok: '', zero: 'Zerado', unavailable: 'Indisponível', not_synced: 'Ainda não sincronizado' };
/** Cor semântica da variação: custo/CPC/CPL melhoram quando caem. */
export function deltaTone(change: number | null, lowerIsBetter: boolean) {
  if (change === null || Math.abs(change) < 0.5) return 'text-muted';
  return (change > 0) !== lowerIsBetter ? 'text-ok' : 'text-danger';
}
export const deltaText = (change: number | null) => change === null ? 'sem comparação' : (change > 0 ? '▲ ' : change < 0 ? '▼ ' : '') + Math.abs(change).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '% vs. anterior';
