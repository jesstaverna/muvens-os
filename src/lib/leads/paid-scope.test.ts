import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {leadBoardHref,leadModalHref,PAID_LEAD_SOURCES} from './modal-navigation';

describe('Leads pagos em destaque; prospecção anterior preservada no histórico',()=>{
 it('reconhece Google Ads e Meta Ads como canais pagos',()=>{
  expect(PAID_LEAD_SOURCES).toContain('Google Ads');
  expect(PAID_LEAD_SOURCES).toContain('Meta Ads');
  expect(PAID_LEAD_SOURCES).not.toContain('Prospecção (Google Maps)');
 });
 it('a visão padrão mostra todos os leads, com filtro explícito para só anúncios',()=>{
  expect(leadBoardHref({from:'kanban',scope:'all'})).toBe('/crm');
  expect(leadBoardHref({from:'kanban',scope:'paid'})).toBe('/crm?scope=paid');
  expect(leadModalHref('abc',{from:'lista',scope:'paid'})).toBe('/crm/abc?from=lista&scope=paid');
 });
 it('CRM e navegação entre fichas compartilham o filtro de canais pagos',()=>{
  const root=process.cwd();
  const board=readFileSync(join(root,'src/app/(app)/crm/page.tsx'),'utf8');
  const modal=readFileSync(join(root,'src/app/(app)/crm/@modal/(.)[id]/page.tsx'),'utf8');
  expect(board).toContain("scope==='paid'");
  expect(board).toContain("query=query.in('source',[...PAID_LEAD_SOURCES])");
  expect(modal).toContain("query=query.in('source',[...PAID_LEAD_SOURCES])");
 });
 it('o acesso de prospecção abre os leads reais sem excluir dados históricos',()=>{
  const page=readFileSync(join(process.cwd(),'src/app/(app)/prospeccao/page.tsx'),'utf8');
  expect(page).toContain("if(!sp.tab)redirect('/crm')");
 });
});
