import {describe,expect,it,vi} from 'vitest';
import {leadBoardHref,leadModalHref} from '../leads/modal-navigation';
import {prospectBoardHref} from '../prospecting/modal-navigation';
import {taskNeighbors} from '../../app/(app)/projetos/TaskOverlayWorkspace';

vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn(),back:vi.fn(),replace:vi.fn()})}));

describe('Modal: retorno e navegação entre registros',()=>{
 it('CRM restaura visualização, busca, proprietário, origem e canal',()=>{
  const filters={from:'lista' as const,q:'contabilidade',owner:'5a313539-05e1-4e31-b5f3-d4c4027e9650',origin:'gmn',channel:'Google Ads'};
  expect(leadBoardHref(filters)).toBe('/crm?view=lista&q=contabilidade&owner=5a313539-05e1-4e31-b5f3-d4c4027e9650&origin=gmn&channel=Google+Ads');
  expect(leadModalHref('abc',filters)).toContain('origin=gmn');
 });
 it('CRM Kanban sem filtros volta ao mesmo painel',()=>{
  expect(leadBoardHref({from:'kanban'})).toBe('/crm');
 });
 it('Prospecção usa um fallback correspondente à seção de origem',()=>{
  expect(prospectBoardHref('kanban')).toBe('/prospeccao?tab=kanban');
  expect(prospectBoardHref('prospectos')).toBe('/prospeccao?tab=prospectos&grp=todos');
  expect(prospectBoardHref('fila')).toBe('/prospeccao?tab=fila');
  expect(prospectBoardHref('radar')).toBe('/prospeccao?tab=radar');
 });
 it('Tarefas só navega entre cards atualmente exibidos',()=>{
  const items=[{id:'a',title:'A'},{id:'b',title:'B'},{id:'c',title:'C'}];
  expect(taskNeighbors(items,'a')).toEqual({previous:null,next:items[1]});
  expect(taskNeighbors(items,'b')).toEqual({previous:items[0],next:items[2]});
  expect(taskNeighbors(items,'c')).toEqual({previous:items[1],next:null});
  expect(taskNeighbors(items,'outro')).toEqual({previous:null,next:null});
 });
});
