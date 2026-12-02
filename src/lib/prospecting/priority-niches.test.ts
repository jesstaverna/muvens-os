import {describe,it,expect} from 'vitest';
import {NICHE_GROUPS} from './niches';
import {
  PRIORITY_NICHES,DEFAULT_NICHE_SEARCH_CITY,
  prepareNicheSearchHref,matchingPriorityNiche
} from './priority-niches';

describe('prioridades comerciais da Muvens',()=>{
  it('mantém contabilidade e advocacia em primeiro lugar e sem prometer demanda comprovada',()=>{
    expect(PRIORITY_NICHES.slice(0,2).map(n=>n.id)).toEqual(['contabilidade','advocacia']);
    expect(PRIORITY_NICHES.every(n=>n.why.length>12&&n.offer.length>8)).toBe(true);
    expect(PRIORITY_NICHES.filter(n=>n.focus==='principal')).toHaveLength(2);
  });
  it('usa exclusivamente nichos já suportados pelas sugestões do campo de busca',()=>{
    const terms=new Set(NICHE_GROUPS.flatMap(g=>g.options.map(op=>op.q)));
    expect(new Set(PRIORITY_NICHES.map(n=>n.id)).size).toBe(PRIORITY_NICHES.length);
    expect(new Set(PRIORITY_NICHES.map(n=>n.term)).size).toBe(PRIORITY_NICHES.length);
    for(const niche of PRIORITY_NICHES){
      expect(terms.has(niche.term)).toBe(true);
      expect(matchingPriorityNiche(niche.term)).toBe(true);
    }
    expect(matchingPriorityNiche('público aleatório')).toBe(false);
  });
  it('prepara a busca com nicho e cidade sem chamar ação de pesquisa',()=>{
    const url=new URL(prepareNicheSearchHref('clínica odontológica'),'https://example.com');
    expect(url.pathname).toBe('/prospeccao');
    expect(url.searchParams.get('tab')).toBe('radar');
    expect(url.searchParams.get('nicheSug')).toBe('clínica odontológica');
    expect(url.searchParams.get('citySug')).toBe(DEFAULT_NICHE_SEARCH_CITY);
    expect(url.hash).toBe('#buscar-empresas');
  });
  it('codifica cidade e termo de busca de forma segura',()=>{
    const url=new URL(prepareNicheSearchHref('advocacia & consultoria','São José dos Pinhais'),'https://example.com');
    expect(url.searchParams.get('nicheSug')).toBe('advocacia & consultoria');
    expect(url.searchParams.get('citySug')).toBe('São José dos Pinhais');
  });
});
