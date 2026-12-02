import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {PriorityNiches} from './PriorityNiches';

describe('nichos estratégicos no Radar',()=>{
  it('apresenta 6 segmentos com prioridades, oferta sugerida e CTA de preparar busca',()=>{
    const html=renderToStaticMarkup(<PriorityNiches/>);
    expect(html).toContain('Nichos quentes para testar');
    expect(html).toContain('Curadoria comercial');
    expect(html).toContain('Escritórios de contabilidade');
    expect(html).toContain('advocacia');
    expect(html).toContain('Clínicas odontológicas');
    expect(html).toContain('Foco Muvens');
    expect((html.match(/Preparar busca/g)??[])).toHaveLength(6);
    expect(html).toContain('Buscar prospectos');
    expect(html).toContain('Não é ranking de demanda comprovada');
    expect(html).toContain('#buscar-empresas');
  });

  it('leva a cidade selecionada na sugestão e não cria buscas automáticas',()=>{
    const html=renderToStaticMarkup(<PriorityNiches city="São José dos Pinhais"/>);
    expect(html).toContain('citySug=S%C3%A3o+Jos%C3%A9+dos+Pinhais');
    expect(html).toContain('nicheSug=escrit%C3%B3rio+de+contabilidade');
    expect(html).not.toContain('action="/prospeccao"');
    expect(html).not.toContain('type="submit"');
  });
});
