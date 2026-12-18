/**
 * Navegação do Muvens OS 2.0: 6 áreas fixas, sem submenu.
 * Cada área agrupa módulos existentes; os módulos aparecem como abas no topo da tela,
 * então nenhum recurso some, só deixa de ocupar espaço no menu lateral.
 */

export type V2Item = { key: string; label: string; href: string; phase: number };

export type V2SectionKey = 'visao-geral' | 'comercial' | 'clientes' | 'projetos' | 'marketing' | 'financeiro' | 'configuracoes';

type SectionDef = {
  key: V2SectionKey;
  label: string;
  /** Módulos (chaves de MODULES) que formam a área, na ordem das abas. */
  modules: { key: string; tab: string; href?: string }[];
  /** Caminhos extras que também pertencem à área (páginas sem módulo próprio). */
  extraPaths?: string[];
  /** Destino fixo da área, quando não é o primeiro módulo permitido. */
  href?: string;
};

export const V2_HOME = '/v2';

const SECTIONS: SectionDef[] = [
  { key: 'visao-geral', label: 'Visão geral', href: V2_HOME, modules: [{ key: 'dashboard', tab: 'Resumo', href: V2_HOME }, { key: 'metas', tab: 'Metas' }, { key: 'relatorios', tab: 'Relatórios' }], extraPaths: ['/dashboard', '/alertas'] },
  { key: 'comercial', label: 'Comercial', modules: [
    { key: 'crm', tab: 'Funil' },
    { key: 'prospeccao', tab: 'Prospecção', href: '/prospeccao?tab=prospectos&grp=todos&min=0' },
    { key: 'linkedin', tab: 'LinkedIn' },
    { key: 'propostas', tab: 'Propostas' },
    { key: 'contratos', tab: 'Contratos' },
    { key: 'inteligencia-mercado', tab: 'Mercado' },
  ] },
  { key: 'clientes', label: 'Clientes', modules: [{ key: 'clientes', tab: 'Clientes' }, { key: 'brand', tab: 'Marca' }, { key: 'portal', tab: 'Portal' }] },
  { key: 'projetos', label: 'Projetos', modules: [{ key: 'projetos', tab: 'Kanban' }, { key: 'calendario', tab: 'Calendário' }] },
  { key: 'marketing', label: 'Marketing', modules: [{ key: 'marketing', tab: 'Redes sociais' }, { key: 'trafego', tab: 'Tráfego pago' }] },
  { key: 'financeiro', label: 'Financeiro', modules: [{ key: 'financeiro', tab: 'Financeiro' }] },
  { key: 'configuracoes', label: 'Configurações', modules: [{ key: 'configuracoes', tab: 'Configurações' }, { key: 'automacoes', tab: 'Processos' }] },
];

export type V2Tab = { key: string; label: string; href: string };
export type V2Section = { key: V2SectionKey; label: string; href: string; tabs: V2Tab[]; paths: string[] };

const pathOf = (href: string) => href.split('?')[0];
const within = (pathname: string, path: string) => pathname === path || pathname.startsWith(path + '/');

/** Áreas que o usuário pode ver, com abas só dos módulos liberados e já disponíveis. */
export function v2Sections(items: readonly V2Item[]): V2Section[] {
  const allowed = new Map(items.map((item) => [item.key, item]));
  return SECTIONS.flatMap((section) => {
    const tabs = section.modules.flatMap((m) => {
      const item = allowed.get(m.key);
      if (!item || item.phase > 1) return [];
      return [{ key: m.key, label: m.tab, href: m.href ?? item.href }];
    });
    if (!tabs.length) return [];
    const paths = [...tabs.map((t) => pathOf(t.href)), ...section.modules.flatMap((m) => (allowed.get(m.key) ? [pathOf(allowed.get(m.key)!.href)] : [])), ...(section.extraPaths ?? [])];
    return [{ key: section.key, label: section.label, href: section.href ?? tabs[0].href, tabs, paths: [...new Set(paths)] }];
  });
}

/** Área ativa para o caminho atual. */
export function v2ActiveSection(sections: readonly V2Section[], pathname: string) {
  return sections.find((s) => s.paths.some((p) => within(pathname, p)));
}

/** Aba ativa dentro da área. */
export function v2ActiveTab(section: V2Section | undefined, pathname: string) {
  return section?.tabs.find((t) => within(pathname, pathOf(t.href)));
}
