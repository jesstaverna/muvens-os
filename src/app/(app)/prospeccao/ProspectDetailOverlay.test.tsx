import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProspectDetailOverlay} from './ProspectDetailOverlay';

vi.mock('next/navigation',()=>({useRouter:()=>({back:vi.fn()})}));

describe('Prospect detail overlay',()=>{
  const base={
    id:'02bf1ee3-ddb6-47fa-95cc-975c1076c859',
    name:'Contabilidade de exemplo',
    source:'radar' as const,
    previous:{id:'9e3f16b8-501b-4c56-a0c6-99fdce67b4f9',name:'Empresa anterior'},
    next:{id:'ac2f4b82-72b2-433d-a739-e43e87ddb632',name:'Próxima empresa'}
  };

  it('renders a modal above the blurred dashboard',()=>{
    const html=renderToStaticMarkup(<ProspectDetailOverlay {...base}>
      <p>Diagnóstico existente e seguro</p>
    </ProspectDetailOverlay>);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('data-prospect-modal="true"');
    expect(html).toContain('backdrop-blur-');
    expect(html).toContain('overflow-y-auto');
    expect(html).toContain('Contabilidade de exemplo');
    expect(html).toContain('Diagnóstico existente e seguro');
    expect(html).toContain('Fechar detalhes e voltar à prospecção');
  });

  it('provides shortcuts to diagnosis, qualification and history',()=>{
    const html=renderToStaticMarkup(<ProspectDetailOverlay {...base}><p>Conteúdo</p></ProspectDetailOverlay>);
    for(const section of ['Resumo','Qualificação','Diagnóstico','Abordagem','Histórico','Contato e ações'])
      expect(html).toContain(section);
    expect(html).toContain('aria-label="Seções do prospecto"');
  });

  it('navigates among prospects without leaving the same UI route',()=>{
    const html=renderToStaticMarkup(<ProspectDetailOverlay {...base}><div/></ProspectDetailOverlay>);
    expect(html).toContain('/prospeccao/'+base.previous.id+'?from=radar');
    expect(html).toContain('/prospeccao/'+base.next.id+'?from=radar');
    expect(html).toContain('Prospecto anterior');
    expect(html).toContain('Próximo prospecto');
  });

  it('disables unavailable adjacent records',()=>{
    const html=renderToStaticMarkup(<ProspectDetailOverlay {...base} previous={null} next={null}><div/></ProspectDetailOverlay>);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('tabindex="-1"');
  });

  it('keeps a direct full-page href for bookmarking',()=>{
    const html=renderToStaticMarkup(<ProspectDetailOverlay {...base}><div/></ProspectDetailOverlay>);
    expect(html).toContain('href="/prospeccao/'+base.id+'"');
    expect(html).toContain('Abrir página');
  });
});
