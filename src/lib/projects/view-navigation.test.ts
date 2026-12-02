import {describe,expect,it} from 'vitest';
import {ADVANCED_PROJECT_VIEWS,PRIMARY_PROJECT_VIEWS,availableProjectViews,normalizeTaskSearch,projectViewHref,PROJECT_LIST_PAGE_SIZE,projectListPage,projectListPageHref} from './view-navigation';

describe('Projetos — navegação simplificada',()=>{
  it('mantém três visões principais e demais visões acessíveis',()=>{
    expect(PRIMARY_PROJECT_VIEWS.map(x=>x.key)).toEqual(['kanban','lista','calendario']);
    expect(ADVANCED_PROJECT_VIEWS.some(x=>x.key==='timeline')).toBe(true);
    expect(availableProjectViews('admin')).toContain('rentabilidade');
    expect(availableProjectViews('admin')).toContain('avisos');
    expect(availableProjectViews('designer')).not.toContain('rentabilidade');
    expect(availableProjectViews('designer')).not.toContain('avisos');
  });
  it('não perde cliente, projeto, período ou filtros ao mudar de aba',()=>{
    const href=projectViewHref('calendario',{
      client:'aaa-111',project:'bbb-222',me:'1',assignee:'ccc-333',
      priority:'alta',status:'em_andamento',q:' Carrossel 2027 ',
      by:'pessoa',d:'30',
    });
    const url=new URL('https://example.com'+href);
    expect(url.searchParams.get('view')).toBe('calendario');
    expect(url.searchParams.get('client')).toBe('aaa-111');
    expect(url.searchParams.get('project')).toBe('bbb-222');
    expect(url.searchParams.get('me')).toBe('1');
    expect(url.searchParams.get('assignee')).toBe('ccc-333');
    expect(url.searchParams.get('q')).toBe('Carrossel 2027');
    expect(url.searchParams.get('priority')).toBe('alta');
    expect(url.searchParams.get('status')).toBe('em_andamento');
    expect(url.searchParams.get('by')).toBe('pessoa');
    expect(url.searchParams.get('d')).toBe('30');
  });
  it('preserva agrupamento por responsável ao aplicar filtros e permite voltar por etapa',()=>{
    const p=new URL('https://example.com'+projectViewHref('kanban',{board:'person',client:'client-a',priority:'alta'}));
    expect(p.searchParams.get('board')).toBe('person');
    expect(p.searchParams.get('client')).toBe('client-a');
    expect(p.searchParams.get('priority')).toBe('alta');
    const s=new URL('https://example.com'+projectViewHref('kanban',{board:'status',client:'client-a'}));
    expect(s.searchParams.get('board')).toBe('status');
    expect(s.searchParams.get('client')).toBe('client-a');
  });
  it('pagina a lista sem perder os filtros',()=>{
    expect(PROJECT_LIST_PAGE_SIZE).toBe(80);
    expect(projectListPage('2')).toBe(2);
    expect(projectListPage('0')).toBe(1);
    expect(projectListPage('abc')).toBe(1);
    expect(projectListPage('999999')).toBe(1);
    const url=new URL('https://example.com'+projectListPageHref({client:'cliente-x',q:'Site'},3));
    expect(url.searchParams.get('page')).toBe('3');
    expect(url.searchParams.get('client')).toBe('cliente-x');
    expect(url.searchParams.get('q')).toBe('Site');
  });
  it('limita tamanho de busca e ignora busca vazia',()=>{
    expect(normalizeTaskSearch('  urgência  ')).toBe('urgência');
    expect(normalizeTaskSearch('x'.repeat(200))).toHaveLength(80);
    expect(projectViewHref('lista',{q:'   '})).toBe('/projetos?view=lista');
  });
});
