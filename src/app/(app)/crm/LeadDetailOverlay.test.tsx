import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {LeadDetailOverlay} from './LeadDetailOverlay';

vi.mock('next/navigation',()=>({useRouter:()=>({back:vi.fn()})}));

const props={
  id:'3f5e452a-2bfb-4d96-b7fa-1e6e121d915d',
  name:'Lead Exemplo',
  company:'Escritório de Contabilidade',
  stage:'Primeiro contato',
  filters:{from:'kanban' as const,owner:'706a8417-3b03-47d0-86de-f0bcb3c2704e',q:'Contábil'},
  previous:{id:'371e5d41-f08d-4ad5-9c10-8b0a874977d6',name:'Lead A'},
  next:{id:'08f46ce3-dccb-490f-91bc-7c2df16cbfd5',name:'Lead B'}
};
describe('CRM lead overlay',()=>{
  it('keeps the dashboard behind a blurred accessible modal',()=>{
    const html=renderToStaticMarkup(<LeadDetailOverlay {...props}><p>Dados do lead</p></LeadDetailOverlay>);
    expect(html).toContain('data-crm-lead-modal="true"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('backdrop-blur-[5px]');
    expect(html).toContain('Lead Exemplo');
    expect(html).toContain('Fechar ficha e voltar ao CRM');
    expect(html).toContain('overflow-y-auto');
  });
  it('exposes the six lead areas in the sticky header',()=>{
    const html=renderToStaticMarkup(<LeadDetailOverlay {...props}><p>Conteúdo</p></LeadDetailOverlay>);
    for(const tab of ['Dados do lead','Origem','Qualificação','Propostas','Lembretes','Histórico'])
      expect(html).toContain(tab);
    expect(html).toContain('aria-label="Seções do lead"');
  });
  it('preserves filtered Kanban context between adjacent leads',()=>{
    const html=renderToStaticMarkup(<LeadDetailOverlay {...props}><div/></LeadDetailOverlay>);
    expect(html).toContain('/crm/'+props.previous.id+'?from=kanban');
    expect(html).toContain('/crm/'+props.next.id+'?from=kanban');
    expect(html).toContain('q=Cont%C3%A1bil');
    expect(html).toContain('owner='+props.filters.owner);
    expect(html).toContain('Lead anterior');
    expect(html).toContain('Próximo lead');
  });
  it('does not provide dead previous or next links',()=>{
    const html=renderToStaticMarkup(<LeadDetailOverlay {...props} previous={null} next={null}><div/></LeadDetailOverlay>);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('Lead anterior indisponível');
    expect(html).toContain('Próximo lead indisponível');
    expect(html).not.toContain('Nenhum lead anterior</a>');
  });
  it('keeps full detail page accessible directly',()=>{
    const html=renderToStaticMarkup(<LeadDetailOverlay {...props}><div/></LeadDetailOverlay>);
    expect(html).toContain('href="/crm/'+props.id+'"');
    expect(html).toContain('Abrir página');
  });
});
