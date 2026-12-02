import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';
import { _resetRateLimit } from '@/lib/leads/public-form';
import { GMN_FORM } from '@/lib/leads/gmn-request';

const { intake, admin } = vi.hoisted(() => ({ intake: vi.fn(), admin: vi.fn(() => ({})) }));
vi.mock('@/lib/leads/intake', () => ({ intakeLead: intake }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: admin }));
vi.mock('@/lib/app-url', () => ({ appUrl: () => 'https://muvens-os.vercel.app' }));

const base = {
  form_name: GMN_FORM, origem: GMN_FORM, nome: 'Teste', email: 'teste@example.com',
  telefone: '41999999999', empresa: 'Empresa Teste', segmento: 'Contabilidade',
  cidade_uf: 'Curitiba/PR', situacao_perfil: 'Não sei', t: 3000, aceite: true,
  utm_source: 'google', utm_medium: 'cpc', consent_advertising: true, gclid: 'sample',
};
const submit = (body: Record<string, unknown>, origin = 'https://muvensagencia.com.br') =>
  POST(new NextRequest('https://muvens-os.vercel.app/api/public/lead', {
    method: 'POST', headers: { 'Content-Type': 'application/json', origin }, body: JSON.stringify(body),
  }));

describe('GMN public lead endpoint', () => {
  beforeEach(() => { vi.clearAllMocks(); intake.mockReset(); _resetRateLimit(); });
  it('confirms only an identified saved lead', async () => {
    intake.mockResolvedValue({ok:true,leadId:'simulated-id'});
    const res = await submit(base);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ok:true,saved:true,lead_id:'simulated-id',duplicate:false,diagnosis:'none'});
    expect(intake).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({source:'Google Ads',capture_origin:'gmn',gmn_gclid:'sample'}),expect.any(String));
  });
  it('returns no saved confirmation for honeypot or invalid consent', async () => {
    expect(await (await submit({...base,hp:'bot'})).json()).toEqual({ok:true,saved:false});
    expect((await submit({...base,aceite:false})).status).toBe(400);
    expect(intake).not.toHaveBeenCalled();
  });
  it('rejects missing persistence ID even with ok:true', async () => {
    intake.mockResolvedValue({ok:true});
    const res = await submit(base);
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ok:false,saved:false});
  });
  it('flags duplicates, allowing front end to suppress a second conversion', async () => {
    intake.mockResolvedValue({ok:true,leadId:'existing-id',duplicate:true});
    expect(await (await submit(base)).json()).toMatchObject({ok:true,saved:true,duplicate:true,lead_id:'existing-id'});
  });
  it('handles database failure and unapproved origin', async () => {
    intake.mockRejectedValue(new Error('simulated'));
    expect((await submit(base)).status).toBe(500);
    expect((await submit(base,'https://invalid.example')).status).toBe(403);
    expect(intake).toHaveBeenCalledTimes(1);
  });
});
