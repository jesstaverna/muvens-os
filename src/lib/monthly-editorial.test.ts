import {describe,it,expect} from 'vitest';
import {monthlyContentHref,summarizeFormats} from './monthly-editorial';
describe('Unified editorial workspace',()=>{
 it('keeps month, selected activity, filters and legacy flash but drops separate kanban',()=>{
  const u=new URL(monthlyContentHref({brand:'muvens',tab:'calendar',month:'2026-12',view:'kanban',selected:'abc',format:'Reels',ok:'Salvo'}),'https://example.com');
  expect(u.pathname).toBe('/projetos/conteudos');expect(u.searchParams.get('month')).toBe('2026-12');
  expect(u.searchParams.get('selected')).toBe('abc');expect(u.searchParams.get('format')).toBe('Reels');
  expect(u.searchParams.get('ok')).toBe('Salvo');expect(u.searchParams.has('view')).toBe(false);
 });
 it('summarizes real formats without inventing content',()=>{
  expect(summarizeFormats([{format:'Reels'},{format:'Reels'},{format:'Carrossel'},{format:null,channel:'E-mail'}])).toEqual([['Reels',2],['Carrossel',1],['E-mail',1]]);
 });
});
