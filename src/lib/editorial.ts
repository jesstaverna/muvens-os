export const EDITORIAL_PLAN_IDS = { muvens: 'faa64499-52e2-44fd-9688-83a06a34b23a' } as const;
export const EDITORIAL_STATES = [
  { value: 'ideia', label: 'Ideia', tone: 'text-muted bg-subtle' },
  { value: 'planejado', label: 'Planejado', tone: 'text-blue-500 bg-blue-500/10' },
  { value: 'em_producao', label: 'Em produção', tone: 'text-warn bg-amber-500/10' },
  { value: 'em_revisao', label: 'Em revisão', tone: 'text-violet-500 bg-violet-500/10' },
  { value: 'aprovado', label: 'Aprovado', tone: 'text-ok bg-lime/15' },
  { value: 'entregue', label: 'Entregue', tone: 'text-muted bg-subtle' },
  { value: 'pausado', label: 'Pausado', tone: 'text-muted bg-subtle' },
] as const;
export function editorialStatus(value: string) {
  return EDITORIAL_STATES.find(s => s.value === value) ?? { value, label: value === 'concluido' ? 'Concluído' : value === 'ativo' ? 'Ativo' : value, tone: 'text-muted bg-subtle' };
}
export function validDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const t = Date.parse(value + 'T12:00:00Z');
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === value;
}
export function validTime(value: string) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}
export function updateBriefTime(description: string, time: string) {
  const body = description.replace(/^Horário Brasília:[^\r\n]*(?:\r?\n)?/gm, '');
  return time ? 'Horário Brasília: ' + time + '\n' + body : body;
}
