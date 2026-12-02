import {describe,expect,it} from 'vitest';
import {taskCode,taskDisplayTitle,taskProjectClientName} from './task-label';

describe('Nomes de tarefas',()=>{
  it('preserva a numeração global',()=>{
    expect(taskCode(9)).toBe('#00009');
    expect(taskDisplayTitle(9,'Muvens','Criar conteúdo')).toBe('#00009 [MUVENS] Criar conteúdo');
  });
  it('usa o cliente do projeto relacionado',()=>{
    expect(taskProjectClientName({name:'Site institucional',clients:{name:'MUVENS'}})).toBe('MUVENS');
    expect(taskProjectClientName([{name:'LP',clients:[{name:'Cliente A'}]}])).toBe('Cliente A');
  });
  it('usa o projeto como fallback sem inventar cliente',()=>{
    expect(taskProjectClientName({name:'Projeto interno',clients:null})).toBe('Projeto interno');
    expect(taskProjectClientName(null)).toBe(null);
  });
});
