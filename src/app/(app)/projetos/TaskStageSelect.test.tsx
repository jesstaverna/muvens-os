import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {TASK_FLOW} from '@/lib/domain';
import {TaskStageSelect} from './TaskActionForm';

vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock('./actions',()=>({moveTask:vi.fn()}));

describe('TaskStageSelect',()=>{
  it('shows all Kanban stages and selects the current one',()=>{
    const html=renderToStaticMarkup(<TaskStageSelect taskId="task" currentStatus="a_fazer"/>);
    for(const stage of TASK_FLOW)expect(html).toContain('value="'+stage+'"');
    expect(html).toContain('value="a_fazer" selected=""');
    expect(html).toContain('Mover para a coluna');
    expect(html).toContain('Selecione a coluna para mover a tarefa imediatamente.');
    expect(html).not.toContain('type="submit"');
  });
  it('keeps cancelled tasks visible as a disabled current stage for reopening',()=>{
    const html=renderToStaticMarkup(<TaskStageSelect taskId="task" currentStatus="cancelada"/>);
    expect(html).toContain('value="cancelada"');
    expect(html).toContain('Cancelada');
    expect(html).toContain('value="em_andamento"');
  });
});
