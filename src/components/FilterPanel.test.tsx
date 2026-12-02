import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {FilterPanel} from './FilterPanel';

describe('Filtro de páginas operacionais',()=>{
  it('gera formulário GET com nome acessível e aceita filtros próprios',()=>{
    const html=renderToStaticMarkup(
      <FilterPanel ariaLabel="Filtrar tarefas" className="space-y-2">
        <input name="q" defaultValue="Projeto Muvens" />
        <button type="submit">Aplicar</button>
      </FilterPanel>
    );
    expect(html).toContain('method="get"');
    expect(html).toContain('role="search"');
    expect(html).toContain('aria-label="Filtrar tarefas"');
    expect(html).toContain('name="q"');
    expect(html).toContain('space-y-2');
  });
});
