/** Rotas e filtros consistentes entre as visualizações de Projetos e Tarefas. */
export type ProjectView = 'kanban' | 'lista' | 'calendario' | 'timeline'
  | 'metricas' | 'pessoas' | 'projetos' | 'entregaveis' | 'rentabilidade' | 'avisos';

export const PRIMARY_PROJECT_VIEWS: ReadonlyArray<{key: ProjectView; label: string}> = [
  {key:'kanban',label:'Kanban'},
  {key:'lista',label:'Lista'},
  {key:'calendario',label:'Calendário'},
];

export const ADVANCED_PROJECT_VIEWS: ReadonlyArray<{key: ProjectView; label: string}> = [
  {key:'timeline',label:'Linha do tempo'},
  {key:'projetos',label:'Projetos por cliente'},
  {key:'pessoas',label:'Pessoas por projeto'},
  {key:'entregaveis',label:'Entregáveis contratados'},
  {key:'metricas',label:'Métricas'},
  {key:'rentabilidade',label:'Rentabilidade'},
  {key:'avisos',label:'Prazos e avisos'},
];

export type ProjectFilters = {
  client?:string; project?:string; me?:string; assignee?:string; priority?:string;
  status?:string; q?:string; by?:string; d?:string;
};

/** Mantém filtros aplicados ao trocar de visualização. */
export function projectViewHref(view: ProjectView, filters: ProjectFilters) {
  const params = new URLSearchParams({view});
  for(const key of ['client','project','me','assignee','priority','status','q','by','d'] as const) {
    const value = filters[key];
    if(value && (key!=='q'||value.trim())) params.set(key,key==='q'?value.trim():value);
  }
  return '/projetos?'+params.toString();
}

/** Evita buscas gigantes/acidentais em campos de texto. */
export function normalizeTaskSearch(value:string|undefined):string {
  return (value??'').trim().slice(0,80);
}

export function availableProjectViews(role:string):ProjectView[] {
  const views:ProjectView[]=[...PRIMARY_PROJECT_VIEWS.map(item=>item.key),
    ...ADVANCED_PROJECT_VIEWS.filter(item=>item.key!=='rentabilidade'&&item.key!=='avisos')
      .map(item=>item.key)];
  if(['admin','financeiro'].includes(role)) views.push('rentabilidade');
  if(role==='admin')views.push('avisos');
  return views;
}
