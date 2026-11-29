import { describe, expect, it } from 'vitest';
import { normalizeLead } from './normalize';
import { formLeadNotification } from './form-notifications';
describe('form lead notification', () => {
  it('links a prioritized site request to its CRM record', () => {
    const lead = normalizeLead({ nome: 'Teste', email: 'teste@example.com', empresa: 'Contabilidade Teste', servico: 'Desenvolvimento de sites', modalidade: 'Criar um site', prazo: 'Assim que possível', orcamento: 'R$ 4.500–7.000', triagem_sugerida: 'Prioritário' })!;
    const n = formLeadNotification(lead, 'lead-1', 'user-1');
    expect(n).toMatchObject({ user_id: 'user-1', link: '/crm/lead-1', severity: 'warning', dedupe_key: 'inbound-form:lead-1:user-1' });
    expect(n?.body).toContain('R$ 4.500–7.000');
    expect(n?.body).not.toContain('teste@example.com');
    expect(formLeadNotification(lead, 'lead-1', 'user-2')?.dedupe_key).not.toBe(n?.dedupe_key);
  });
  it('includes general diagnostic requests but ignores unrelated leads', () => {
    const lead = normalizeLead({ nome: 'Teste', email: 'teste@example.com', servico: 'Diagnóstico gratuito' })!;
    expect(formLeadNotification(lead, 'lead-1', 'user-1')?.title).toContain('diagnóstico');
    expect(formLeadNotification({ ...lead, interest: 'Social media' }, 'lead-1', 'user-1')).toBeNull();
  });
});
