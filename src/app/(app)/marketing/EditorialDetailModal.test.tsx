import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {EditorialDetailModal} from './EditorialDetailModal';
import type {EditorialBoardCard} from './EditorialKanban';

vi.mock('next/navigation',()=>({
  useRouter:()=>({back:vi.fn(),refresh:vi.fn(),push:vi.fn()})
}));

const card:EditorialBoardCard={
  id:'73a25966-0183-4212-94c5-10eb77127a1b',
  title:'Seu escritório é indicado. E depois?',
  channel:'Instagram',
  format:'Carrossel',
  status:'planejado',
  planned_on:'2026-12-07',
  description:'COPY / ROTEIRO\nUm bom site melhora o próximo passo.\nDIREÇÃO\nFundo preto e verde.',
  cta:'Comente SITE',
  destination_url:'https://muvensagencia.com.br/sites',
  task_id:null
};
const options={
  card,production:null,canEdit:false,saving:false,
  onMove:vi.fn(),onClose:vi.fn(),
  fullHref:'/marketing?brand=muvens&tab=calendar&selected='+card.id,
};

describe('editorial contextual detail uses the Muvens OS global shell',()=>{
  it('opens the wide blurred workspace with its existing tabs and sidebar',()=>{
    const html=renderToStaticMarkup(<EditorialDetailModal {...options}/>);
    expect(html).toContain('data-detail-overlay="true"');
    expect(html).toContain('backdrop-blur-[5px]');
    expect(html).toContain('max-w-[1440px]');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('Seu escritório é indicado. E depois?');
    expect(html).toContain('Seções do conteúdo');
    expect(html).toContain('Descrição');
    expect(html).toContain('Etapas');
    expect(html).toContain('Comentários');
    expect(html).toContain('Etapa e detalhes do conteúdo');
    expect(html).toContain('Página completa');
  });
  it('shows adjacent card navigation as controlled buttons without changing routes',()=>{
    const html=renderToStaticMarkup(<EditorialDetailModal {...options}
      previous={{label:'Anterior',onClick:vi.fn()}}
      next={{label:'Próximo',onClick:vi.fn()}}/>);
    expect(html).toContain('Anterior: Anterior');
    expect(html).toContain('Próxima: Próximo');
    expect(html).not.toContain('Anterior indisponível');
    expect(html).not.toContain('Próxima indisponível');
  });
});
