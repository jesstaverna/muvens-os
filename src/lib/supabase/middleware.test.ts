import { describe, expect, it } from 'vitest';
import { isPublicPath, isSignedCallback } from './middleware';

describe('rotas públicas (verificação OAuth do Google)', () => {
  it.each(['/', '/privacidade', '/termos-de-servico', '/login', '/api/health', '/diagnostico/abc', '/api/public/lead'])('%s é pública', (p) => expect(isPublicPath(p)).toBe(true));
  it.each(['/dashboard', '/crm', '/inteligencia-mercado', '/configuracoes', '/financeiro', '/clientes/123'])('%s exige login', (p) => expect(isPublicPath(p)).toBe(false));
});

describe('callbacks com autenticação própria', () => {
  it.each(['/api/whatsapp/webhook','/api/industrial-radar','/api/industrial-whatsapp'])('%s não redireciona para login', p => { expect(isSignedCallback(p)).toBe(true); expect(isPublicPath(p)).toBe(true); });
  it.each(['/api/whatsapp/webhook/fake','/api/industrial-radar-other','/api/industrial-export'])('%s mantém login', p => { expect(isSignedCallback(p)).toBe(false); expect(isPublicPath(p)).toBe(false); });
});
