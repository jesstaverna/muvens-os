import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {DetailOverlay} from './DetailOverlay';

vi.mock('next/navigation',()=>({useRouter:()=>({back:vi.fn()})}));

const props={
  title:'[HI-MIX] Planejamento Dezembro 2026',
  eyebrow:'Tarefas / Hi-Mix / #12491',
  subtitle:'Cliente Hi-Mix · Entrega',
  fullHref:'/projetos/tarefas/63ca065b-1471-40e5-8583-1e2a7dbb19a1',
  previous:{href:'/projetos/tarefas/2cef29b9-222c-4e29-b7c3-4ec4268eed02',label:'Tarefa anterior'},
  next:{href:'/projetos/tarefas/ea6d43f3-88f5-42cb-9022-df4129638dae',label:'Tarefa seguinte'},
};

describe('Padrão global Muvens OS de detalhe contextual',()=>{
  it('mantém painel escurecido e acessível, grande, com header e conteúdo',()=>{
    const html=renderToStaticMarkup(<DetailOverlay {...props}><p>Comentários e descrição</p></DetailOverlay>);
    expect(html).toContain('data-detail-overlay="true"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('backdrop-blur-[5px]');
    expect(html).toContain('max-w-[1440px]');
    expect(html).toContain('Comentários e descrição');
    expect(html).toContain('Fechar e voltar ao painel');
  });
  it('oferece anterior, próxima e página completa sem alterar a URL da ficha direta',()=>{
    const html=renderToStaticMarkup(<DetailOverlay {...props}><div/></DetailOverlay>);
    expect(html).toContain(props.fullHref);
    expect(html).toContain(props.previous.href);
    expect(html).toContain(props.next.href);
    expect(html).toContain('Página completa');
  });
  it('supports state-driven cards, controlled closing and custom scroll layout',()=>{
    const html=renderToStaticMarkup(<DetailOverlay {...props} onClose={vi.fn()}
      previousAction={{label:'Anterior',onClick:vi.fn()}}
      nextAction={{label:'Seguinte',onClick:vi.fn()}}
      bodyClassName="min-h-0 flex-1 overflow-y-auto">
      <p>Conteúdo editorial</p>
    </DetailOverlay>);
    expect(html).toContain('Anterior: Anterior');
    expect(html).toContain('Próxima: Seguinte');
    expect(html).toContain('Conteúdo editorial');
    expect(html).toContain('min-h-0 flex-1 overflow-y-auto');
  });
  it('desativa atalhos inexistentes sem criar links para registros ausentes',()=>{
    const html=renderToStaticMarkup(<DetailOverlay {...props} previous={null} next={null}><div/></DetailOverlay>);
    expect(html).toContain('Anterior indisponível');
    expect(html).toContain('Próxima indisponível');
    expect(html).not.toContain(props.previous.href);
    expect(html).not.toContain(props.next.href);
  });
});
