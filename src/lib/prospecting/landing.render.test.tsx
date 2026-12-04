import { it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { Landing } from '@/app/diagnostico/[token]/Landing';
it('renderiza a landing consultiva, pontos fortes e contato', () => {
  const h = renderToString(<Landing name="Clínica Bela" category="Clínica odontológica" website={null} score={70} service="site_institucional" site={null} observations={['Não encontramos um site da empresa']} analyzed rating={4.8} reviews={236} email="a@b.com" />);
  for (const t of ['sua reputação já é um diferencial', 'Resumo executivo', 'Pontos fortes', 'Raio-X digital', 'Evidências e oportunidades', 'Jornada do cliente', 'Plano de ação', 'Quem é a Muvens', 'mailto:a@b.com']) expect(h).toContain(t);
  expect(h).not.toContain('Pontuação de oportunidade');
});
it('sem site: não confunde não localizado com inexistente e oculta preços', () => {
  const h = renderToString(<Landing name="Loja X" category="Loja" website={null} score={80} service="site_institucional" site={null} observations={['Não encontramos um site da empresa']} analyzed whatsapp="5541999998888" prices={{ redes_sociais: { from: 990, unit: 'mensal' }, site_institucional: { from: 3000, unit: 'unico' } }} />);
  for (const t of ['Não localizado','Isso não confirma sua inexistência','Não avaliado','wa.me/5541999998888','Confirmar se já existe um site']) expect(h).toContain(t);
  for (const t of ['A partir de','Valores de referência','Tenho interesse','Pontuação de oportunidade']) expect(h).not.toContain(t);
});
it('dados parciais: não atribui reputação, oportunidades ou pontuação sem base', () => {
  const h = renderToString(<Landing name="Loja X" category="Loja" website={null} site={null} observations={[]} analyzed={false} />);
  expect(h).toContain('Os dados disponíveis ainda não sustentam recomendações específicas');
  expect(h).not.toContain('sua reputação já é um diferencial');
  expect(h).not.toContain('A partir de');
});
it('site registrado mas inacessível: distingue falha de ausência de endereço', () => {
  const h = renderToString(<Landing name="Empresa B2B" category="Indústria" website="https://example.com" site={null} observations={[]} analyzed />);
  expect(h).toContain('O endereço registrado não abriu durante a análise');
  expect(h).not.toContain('Confirmar se já existe um site');
});

import { Audit } from '@/app/auditoria-google/[token]/Audit';
it('auditoria do Google: dados observados, o que vemos na auditoria, preço e contato', () => {
  const h = renderToString(<Audit name="Clínica Sorriso" category="Clínica odontológica" website="https://x.com" rating={4.8} reviews={4} hasPhone fromGoogle site={null} observations={[]} analyzed email="a@b.com" price={{ from: 700, unit: 'unico' }} />);
  for (const t of ['Como está o perfil de', 'Clínica Sorriso', '4,8', 'Avaliações no Google (4', 'Fotos e vídeos', 'O que analisamos no seu perfil', 'a partir de', 'sem garantia de posição', 'mailto:a@b.com']) expect(h).toContain(t);
});


it('indicadores animados preservam valores no HTML e navegação acessível',()=>{
 const h=renderToString(<Landing name="Empresa X" website={null} site={null} analyzed={true} observations={[]} rating={4.9} reviews={14}/>);
 expect(h).toContain('4,9');
 expect(h).toContain('Avaliações registradas');
 expect(h).toContain('aria-hidden="true"');
 expect(h).toContain('aria-current="location"');
 expect(h).toContain('href="#oportunidades"');
 expect(h).toContain('lucide-star');
 expect(h).toContain('lucide-message-square-text');
 expect(h).toContain('lucide-triangle-alert');
});

it('GMN usa template exclusivo sem dimensões genéricas ou métricas inventadas',()=>{
 const h=renderToString(<Landing name="Empresa Local" service="google_meu_negocio" site={null} observations={['Possui perfil, mas relata poucos contatos.','Revisar informações comerciais.']} analyzed whatsapp="5541999998888"/>);
 for(const t of ['data-diagnostic-template="gmn"','Possui perfil, mas relata poucos contatos.','Perfil informado','Revisar informações comerciais.','Visibilidade nas buscas locais','Pontos essenciais do perfil no Google','Quero melhorar meu perfil no Google','wa.me/5541999998888'])expect(h).toContain(t);
 for(const t of ['Raio-X digital','Jornada do cliente','Site institucional','Não avaliado','Nota registrada','Avaliações registradas'])expect(h).not.toContain(t);
});
it('GMN apresenta métricas registradas e mantém outros serviços no template genérico',()=>{
 const h=renderToString(<Landing name="Empresa Local" service="google_meu_negocio" site={null} observations={[]} analyzed fromGoogle rating={4.8} reviews={21}/>);
 for(const t of ['Perfil identificado','4,8','Nota registrada','Avaliações registradas'])expect(h).toContain(t);
 const generic=renderToString(<Landing name="Empresa Local" service="site_institucional" site={null} observations={[]} analyzed/>);
 expect(generic).not.toContain('data-diagnostic-template="gmn"');
 expect(generic).toContain('Raio-X digital');
});
