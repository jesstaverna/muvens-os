import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {TaskBoard,type KTask} from './TaskBoard';

vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock('./actions',()=>({moveTask:vi.fn()}));

const task:KTask={
  id:'62fc77a5-57a6-452f-9c25-6086a44d5f5f',
  title:'Revisar homepage',
  task_number:52,
  status:'a_fazer',
  priority:'alta',
  due_on:'2026-12-10',
  assignee:'Pessoa Responsável',
  assignees:[],
  contacts:[],
  client:'MUVENS',
  project:'Site institucional',
  out_of_scope:false,
  late:false,
  starts_on:null,
  review_due_on:null,
  changes_due_on:null,
  area:null,
  origin:'interno',
  project_id:'110d805d-d793-4617-9a89-b0b86e4480a6',
  client_wait_days:0
};

describe('task Kanban contextual navigation',()=>{
  it('opens the task by clicking card content without changing status',()=>{
    const html=renderToStaticMarkup(<TaskBoard tasks={[task]}/>);
    expect(html).toContain('Abrir detalhes da tarefa Revisar homepage');
    expect(html).toContain('href="/projetos/tarefas/'+task.id+'"');
    expect(html).toContain('#00052');
    expect(html).toContain('a_fazer');
    expect(html).toContain('Mover Revisar homepage');
    expect(html).toContain('draggable="true"');
    expect(html).toContain('value="a_fazer"');
  });
});
