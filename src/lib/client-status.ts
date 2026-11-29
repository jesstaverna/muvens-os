export const CLIENT_STATUS = [
  { value: 'ativo', label: 'Ativo', tone: 'bg-lime/30 text-fg' },
  { value: 'pausado', label: 'Inativo / pausado', tone: 'bg-amber-500/15 text-warn' },
  { value: 'encerrado', label: 'Encerrado / cancelado', tone: 'bg-subtle text-muted' },
] as const;
export type ClientStatus = typeof CLIENT_STATUS[number]['value'];
export function isClientStatus(value: unknown): value is ClientStatus {
  return CLIENT_STATUS.some(s => s.value === value);
}
export function statusInfo(value: string) {
  return CLIENT_STATUS.find(s => s.value === value) ?? { label: value, tone: 'bg-subtle text-muted' };
}
export const SERVICE_STATUS = [
  { value: 'ativo', label: 'Ativo' },
  { value: 'pausado', label: 'Pausado' },
  { value: 'encerrado', label: 'Encerrado / cancelado' },
] as const;
