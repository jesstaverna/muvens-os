import { describe, expect, it } from 'vitest';
import { formOrigin } from './FormOriginTag';
describe('CRM acquisition origin', () => {
  it('distinguishes the accounting sites form by its saved metadata', () => {
    expect(formOrigin('Desenvolvimento de sites', 'Origem: Instagram Ads\norigem formulario: LP Sites\nsegmento: Contabilidade')).toBe('sites');
    expect(formOrigin('Desenvolvimento de sites', 'Origem: Indicação')).toBeNull();
  });
  it('recognizes legacy diagnostic labels', () => {
    expect(formOrigin('Diagnóstico gratuito · site_institucional')).toBe('diagnostico');
    expect(formOrigin('Social media', null)).toBeNull();
  });
});
