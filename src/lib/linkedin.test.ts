import {describe,it,expect} from 'vitest';
import {normalizeLinkedIn,parseCSV,renderTemplate,brasilDay} from './linkedin';
import {canAccess} from './permissions';
describe('Prospecção LinkedIn',()=>{
 it('normaliza URL de perfil e rejeita domínios falsos',()=>{
  expect(normalizeLinkedIn('https://br.linkedin.com/in/Exemplo/?trk=abc')).toBe('https://www.linkedin.com/in/exemplo');
  expect(()=>normalizeLinkedIn('https://linkedin.com.evil.test/in/test')).toThrow();
  expect(()=>normalizeLinkedIn('https://www.linkedin.com/company/test')).toThrow();
 });
 it('importa CSV com BOM, aspas, separador e duplicatas',()=>{
  const result=parseCSV('\uFEFFnome;cargo;empresa;linkedin_url;email\r\n"Maria Silva";Diretora;"ABC; Ltda";https://linkedin.com/in/maria;a@b.com\r\nMaria;CEO;ABC;https://www.linkedin.com/in/maria/;\r\nJosé;Analista;XYZ;https://example.com/in/jose;');
  expect(result.rows).toEqual([{full_name:'Maria Silva',role:'Diretora',company:'ABC; Ltda',linkedin_url:'https://www.linkedin.com/in/maria',email:'a@b.com'}]);
  expect(result.duplicates).toBe(1);expect(result.invalid).toBe(1);
 });
 it('interpreta vírgulas e quebra de linha entre aspas',()=>{
  expect(parseCSV('nome,cargo,empresa,linkedin_url,email\n"Ana","Sócia, CEO","Empresa\nSul",linkedin.com/in/ana,').rows[0]?.company).toBe('Empresa\nSul');
 });
 it('renderiza variáveis repetidas',()=>expect(renderTemplate('Oi {{primeiro_nome}}, da {{empresa}}! {{primeiro_nome}}','  Ana Souza','Muvens')).toBe('Oi Ana, da Muvens! Ana'));
 it('calcula o dia local em Brasília',()=>expect(brasilDay(new Date('2026-12-05T01:00:00Z'))).toEqual({start:'2026-12-04T03:00:00.000Z',end:'2026-12-05T03:00:00.000Z'}));
 it('restringe o módulo a admin e comercial',()=>{
  expect(canAccess('admin','linkedin')).toBe(true);expect(canAccess('comercial','linkedin')).toBe(true);
  expect(canAccess('designer','linkedin')).toBe(false);expect(canAccess('cliente','linkedin')).toBe(false);expect(canAccess('financeiro','linkedin')).toBe(false);expect(canAccess('trafego','linkedin')).toBe(false);
 });
});
