import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {TaskOverlayWorkspace,taskIdForOverlay} from './TaskOverlayWorkspace';

vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn(),back:vi.fn()})}));

const origin='https://os.muvensagencia.com.br/projetos?view=kanban';
const id='accbc190-969f-428b-a1f5-3df050f99762';

describe('Ficha de tarefa sobre dashboard',()=>{
  it('intercepta tarefa em qualquer visualização e mantém o contexto de origem',()=>{
    expect(taskIdForOverlay('/projetos/tarefas/'+id,origin)).toBe(id);
    expect(taskIdForOverlay('/projetos/tarefas/'+id+'?from=dashboard',origin)).toBe(id);
    expect(taskIdForOverlay('https://os.muvensagencia.com.br/projetos/tarefas/'+id,origin)).toBe(id);
  });
  it('não intercepta ações de nova tarefa nem links externos',()=>{
    expect(taskIdForOverlay('/projetos/tarefas/nova',origin)).toBeNull();
    expect(taskIdForOverlay('https://outro.site/projetos/tarefas/'+id,origin)).toBeNull();
    expect(taskIdForOverlay('/crm/'+id,origin)).toBeNull();
  });
  it('mantém painel renderizado enquanto a ficha estiver fechada',()=>{
    const html=renderToStaticMarkup(<TaskOverlayWorkspace modal={null}>
      <section><h2>Quadro de Tarefas</h2><a href={'/projetos/tarefas/'+id}>Abrir tarefa</a></section>
    </TaskOverlayWorkspace>);
    expect(html).toContain('Quadro de Tarefas');
    expect(html).toContain('Abrir tarefa');
  });
});
