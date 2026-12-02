import { describe, expect, it } from 'vitest';
import { isPublicPath } from './middleware';

describe('rotas públicas (verificação OAuth do Google)', () => {
  it.each(['/', '/privacidade', '/termos-de-servico', '/login', '/api/health', '/diagnostico/abc', '/api/public/lead'])('%s é pública', (p) => expect(isPublicPath(p)).toBe(true));
  it.each(['/dashboard', '/crm', '/inteligencia-mercado', '/configuracoes', '/financeiro', '/clientes/123'])('%s exige login', (p) => expect(isPublicPath(p)).toBe(false));
});
