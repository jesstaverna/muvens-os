import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const source=(name:string)=>readFileSync(join(process.cwd(),'src/app/(app)',name),'utf8');

describe('Kanban: abrir ficha sem atrapalhar ações dos cards',()=>{
 it('Tarefas marcam os cards e preservam a seleção de status',()=>{
  const board=source('projetos/TaskBoard.tsx');
  const overlay=source('projetos/TaskOverlayWorkspace.tsx');
  expect(board).toContain('data-task-card data-task-id={t.id} data-task-title={t.title}');
  expect(board).toContain('relative z-10 mt-2 w-full');
  expect(overlay).toContain("element.closest<HTMLElement>('[data-task-card]')");
  expect(overlay).toContain("element.closest('button,input,select,textarea,summary,details");
  expect(overlay).toContain('taskIdForOverlay');
 });
 it('CRM abre a ficha por qualquer área do card e mantém Mover independente',()=>{
  const board=source('crm/KanbanBoard.tsx');
  expect(board).toContain('absolute inset-0 z-0 rounded-xl');
  expect(board).toContain('aria-label={\'Abrir ficha de \'+l.name}');
  expect(board).toContain('<details className="relative z-10 text-xs">');
  expect(board).toContain('move(l.id, x)');
 });
 it('Prospecção mantém cards clicáveis e links de CRM separados',()=>{
  const board=source('prospeccao/ProspectKanban.tsx');
  expect(board).toContain('absolute inset-0');
  expect(board).toContain('prospectModalHref(r.id');
  expect(board).toContain('relative z-10 text-xs underline');
 });
});
