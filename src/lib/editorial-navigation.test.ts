import {describe,it,expect} from 'vitest';
import {editorialScheduleHref} from './editorial-navigation';

describe('editorialScheduleHref',()=>{
  it('abre o conteúdo exato dentro do agendamento da MUVENS',()=>{
    const id='b36ad8c3-5f55-42d7-b340-f032bbb18a04';
    expect(editorialScheduleHref(id))
      .toBe('/marketing?brand=muvens&tab=schedule&selected='+id+'#publication-'+id);
  });
  it('codifica identificadores em todos os componentes da URL',()=>{
    const url=editorialScheduleHref('ref com espaço&outro');
    expect(url).toContain('selected=ref+com+espa%C3%A7o%26outro');
    expect(url).toContain('#publication-ref%20com%20espa%C3%A7o%26outro');
  });
});
