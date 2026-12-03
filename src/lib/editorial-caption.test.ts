import {describe,it,expect} from 'vitest';
import {editorialCaption} from './editorial-caption';

describe('editorialCaption',()=>{
  it('preserva quebras e acentuação da legenda sem incluir ManyChat ou checklist',()=>{
    expect(editorialCaption('COPY / ROTEIRO\nArte\nLEGENDA\nSua marca importa.\n\nComente SITE.\nMANYCHAT\nMensagem direta\nCHECKLIST\n[x] Pronto'))
      .toBe('Sua marca importa.\n\nComente SITE.');
  });
  it('não inventa legenda quando a seção não existe',()=>{
    expect(editorialCaption(null)).toBe('');
    expect(editorialCaption('COPY / ROTEIRO\nPost sem legenda')).toBe('');
  });
  it('normaliza final de linha Windows e não inclui seções seguintes',()=>{
    expect(editorialCaption('LEGENDA\r\nLinha 1\r\nLinha 2\r\nCHECKLIST\r\n[x] Item')).toBe('Linha 1\nLinha 2');
  });
  it('não confunde uma menção a LEGENDA dentro de uma linha com o cabeçalho',()=>{
    expect(editorialCaption('A LEGENDA será finalizada\nLEGENDA\nTexto exato\nDIREÇÃO\nNão copiar')).toBe('Texto exato');
  });
});
