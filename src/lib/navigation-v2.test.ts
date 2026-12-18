import { describe, expect, it } from 'vitest';
import { MODULES, type Role } from './permissions';
import { v2ActiveSection, v2ActiveTab, v2Sections } from './navigation-v2';

const forRole = (role: Role) => MODULES.filter((m) => m.roles.includes(role)).map((m) => ({ ...m, phase: m.done ? 1 : m.phase }));

describe('Menu da 2.0', () => {
  it('mostra 7 áreas fixas para admin, na ordem combinada', () => {
    expect(v2Sections(forRole('admin')).map((s) => s.label)).toEqual(['Visão geral', 'Comercial', 'Clientes', 'Projetos', 'Marketing', 'Financeiro', 'Configurações']);
  });

  it('não perde nenhum módulo disponível: todo módulo liberado vira aba de alguma área', () => {
    for (const role of ['admin', 'comercial', 'financeiro', 'designer', 'trafego'] as Role[]) {
      const items = forRole(role).filter((i) => i.phase === 1);
      const tabs = v2Sections(items).flatMap((s) => s.tabs.map((t) => t.key));
      expect(tabs.sort()).toEqual(items.map((i) => i.key).sort());
    }
  });

  it('esconde áreas sem permissão', () => {
    const designer = v2Sections(forRole('designer')).map((s) => s.key);
    expect(designer).not.toContain('financeiro');
    expect(designer).not.toContain('configuracoes');
  });

  it('marca a área e a aba certas a partir do caminho', () => {
    const sections = v2Sections(forRole('admin'));
    const comercial = v2ActiveSection(sections, '/prospeccao/123');
    expect(comercial?.key).toBe('comercial');
    expect(v2ActiveTab(comercial, '/prospeccao/123')?.label).toBe('Prospecção');
    expect(v2ActiveSection(sections, '/calendario')?.key).toBe('projetos');
    expect(v2ActiveSection(sections, '/dashboard')?.key).toBe('visao-geral');
    expect(v2ActiveSection(sections, '/v2')?.href).toBe('/v2');
    expect(v2ActiveSection(sections, '/trafego')?.key).toBe('marketing');
  });
});
