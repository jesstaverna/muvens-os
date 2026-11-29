/** Adapt the /sites landing form without changing the existing diagnostic flow. */
export const SITES_SERVICE = 'Desenvolvimento de sites';
const modalities = ['Criar um site', 'Reformular meu site'];
const deadlines = ['Assim que possível', 'Em até 3 meses', 'Em até 6 meses', 'Ainda estou planejando'];
const budgets = ['Até R$ 4.500', 'R$ 4.500–7.000', 'R$ 7.000–10.000', 'Acima de R$ 10.000', 'Indefinido'];
export interface SitesRequest { modalidade: string; prazo: string; orcamento: string }

export function parseSitesRequest(b: Record<string, unknown>): { kind: 'diagnostic' } | { kind: 'invalid'; error: string } | { kind: 'sites'; fields: SitesRequest } {
  if (b.form_name !== 'LP Sites' && b.origem !== 'LP Sites') return { kind: 'diagnostic' };
  const modalidade = String(b.modalidade ?? ''), prazo = String(b.prazo ?? ''), orcamento = String(b.orcamento ?? '');
  if (!modalities.includes(modalidade) || !deadlines.includes(prazo) || !budgets.includes(orcamento)) return { kind: 'invalid', error: 'Confira a modalidade, o prazo e o orçamento do projeto.' };
  return { kind: 'sites', fields: { modalidade, prazo, orcamento } };
}

/** Triage suggestion only; the general marketing questionnaire uses a monthly budget and is not equivalent. */
export function sitesTriage(fields: SitesRequest): 'Prioritário' | 'A qualificar' | 'Planejamento' {
  if (fields.prazo === 'Ainda estou planejando' || fields.prazo === 'Em até 6 meses') return 'Planejamento';
  if (fields.prazo === 'Assim que possível' && budgets.slice(1, 4).includes(fields.orcamento)) return 'Prioritário';
  return 'A qualificar';
}

export function sitesMetadata(fields: SitesRequest) {
  return { origem_formulario: 'LP Sites', segmento: 'Contabilidade', oferta: 'Avaliação gratuita', modalidade: fields.modalidade, prazo: fields.prazo, orcamento: fields.orcamento, triagem_sugerida: sitesTriage(fields) };
}
