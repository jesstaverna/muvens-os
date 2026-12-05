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
  expect(board).not.toContain('absolute inset-0 z-0 rounded-xl');
  expect(board).toContain('draggable={!pending}');
  expect(board).toContain("e.dataTransfer.effectAllowed='move'");
  expect(board).toContain("e.dataTransfer.dropEffect='move'");
  expect(board).toContain('onDragEnd={endDrag}');
  expect(board).toContain('endDrag();move(id,s)');
  expect(board).toContain('if(suppressClick.current||e.defaultPrevented');
  expect(board).toContain(".closest('a,button,details,input,select,textarea')");
  expect(board).toContain('router.push(modalFilters?leadModalHref');
  expect(board).toContain('<Link draggable={false}');
  expect(board).toContain('onClick={e=>e.stopPropagation()}');
  expect(board).toContain('move(l.id, x)');
 });
 it('Prospecção mantém cards clicáveis e links de CRM separados',()=>{
  const board=source('prospeccao/ProspectKanban.tsx');
  expect(board).toContain('absolute inset-0');
  expect(board).toContain('prospectModalHref(r.id');
  expect(board).toContain('relative z-10 text-xs underline');
 });
});

 it('CRM separa navegação do quadro e arraste dos leads',()=>{
 const board=source('crm/KanbanBoard.tsx');
 expect(board).toContain('onPointerDown={beginPan}');
 expect(board).toContain('el.setPointerCapture(e.pointerId)');
 expect(board).toContain('el.scrollLeft=p.left-dx');
 expect(board).toContain(".closest('article,a,button,input,select,textarea,summary,details')");
 expect(board).toContain('overflow-y-auto overscroll-y-contain');
 expect(board).toContain('Colunas anteriores');
 expect(board).toContain('Próximas colunas');
 });

it('Tarefas permitem navegar pelo fundo sem capturar cards ou controles',()=>{
 const board=source('projetos/TaskBoard.tsx');
 const overlay=source('projetos/TaskOverlayWorkspace.tsx');
 expect(board).toContain('onPointerDown={beginPan}');
 expect(board).toContain("closest('article,a,button,input,select,textarea,summary,details')");
 expect(board).toContain('el.scrollLeft=p.left-dx');
 expect(board).toContain('overflow-y-auto overscroll-y-contain');
 expect(board).toContain('onLostPointerCapture={endPan}');
 expect(board).not.toContain('absolute inset-0 z-0');
 expect(board).toContain("e.dataTransfer.effectAllowed='move'");
 expect(board).toContain('onDragEnd={endDrag}');
 expect(board).toContain('endDrag();move(id,key)');
 expect(board).toContain('onDragOver={e=>scrollEdge(e.clientX)}');
 expect(overlay).toContain("card?.dataset.taskDrag==='1'&&event.detail>0");
 expect(board).toContain('delete e.currentTarget.dataset.taskDrag');
 expect(board).toContain('[showEmpty,tagFilter,visibleColumns.length,tasks.length,height]');
});
