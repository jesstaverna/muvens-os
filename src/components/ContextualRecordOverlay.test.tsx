import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {ContextualRecordOverlay} from './ContextualRecordOverlay';

vi.mock('next/navigation',()=>({useRouter:()=>({back:vi.fn()})}));

describe('ContextualRecordOverlay',()=>{
  const base={
    title:'#00052 [MUVENS] Revisar homepage',
    subtitle:'Projeto de identidade',
    eyebrow:'Projetos · Tarefa',
    width:'comfortable' as const,
    fullPageHref:'/projetos/tarefas/62fc77a5-57a6-452f-9c25-6086a44d5f5f',
    previous:{href:'/projetos/tarefas/a',label:'Anterior'},
    next:{href:'/projetos/tarefas/b',label:'Próxima'}
  };

  it('renders a centered, constrained accessible dialog above a blurred board',()=>{
    const html=renderToStaticMarkup(<ContextualRecordOverlay {...base}>
      <p>Descrição, etapas e comentários existentes</p>
    </ContextualRecordOverlay>);
    expect(html).toContain('data-record-overlay="true"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('backdrop-blur-[6px]');
    expect(html).toContain('sm:max-w-[1080px]');
    expect(html).toContain('h-[100dvh]');
    expect(html).toContain('overflow-y-auto');
    expect(html).toContain('Descrição, etapas e comentários existentes');
    expect(html).toContain('Fechar ficha e voltar ao painel');
  });

  it('keeps full-page route and supports previous and next entries',()=>{
    const html=renderToStaticMarkup(<ContextualRecordOverlay {...base}><div/></ContextualRecordOverlay>);
    expect(html).toContain('href="'+base.fullPageHref+'"');
    expect(html).toContain('Abrir página');
    expect(html).toContain('href="'+base.previous.href+'"');
    expect(html).toContain('href="'+base.next.href+'"');
    expect(html).toContain('Registro anterior');
    expect(html).toContain('Próximo registro');
  });

  it('does not expose dead previous or next links',()=>{
    const html=renderToStaticMarkup(<ContextualRecordOverlay {...base} previous={null} next={null}><div/></ContextualRecordOverlay>);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('Registro anterior indisponível');
    expect(html).toContain('Próximo registro indisponível');
    expect(html).not.toContain('href="/projetos/tarefas/a"');
  });

  it('supports a narrower default presentation for other modules',()=>{
    const html=renderToStaticMarkup(<ContextualRecordOverlay title="Lead de teste"
      fullPageHref="/crm/example"><div/></ContextualRecordOverlay>);
    expect(html).toContain('sm:max-w-[940px]');
    expect(html).toContain('Lead de teste');
  });
});
