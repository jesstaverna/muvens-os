import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {TaskBoard,type KTask} from './TaskBoard';

vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock('./actions',()=>({moveTask:vi.fn()}));

const task:KTask={
  id:'acbcc190-969f-428b-a1f5-3df050f99762',
  title:'Criar carrossel de dezembro',
  task_number:101,
  status:'em_andamento',
  priority:'media',
  due_on:'2026-12-09',
  assignee:'Equipe de design',assignees:['Colaboradora'],
  contacts:[],client:'Muvens',project:'Conteúdo dezembro',
  out_of_scope:false,late:false,starts_on:null,
  review_due_on:null,changes_due_on:null,area:'social_media',
  origin:'interno',project_id:'dd5b9e8e-ef1a-4857-9d19-9bb0837ca680',
  client_wait_days:0,
  checklistTotal:3,checklistDone:2,
  tags:[{id:'tag-1',name:'Revisão de arte',color:'#B6A2F6'}]
};

describe('TaskBoard colored tags',()=>{
  it('shows team assignments, tags and local tag filtering in the Kanban',()=>{
    const html=renderToStaticMarkup(<TaskBoard tasks={[task]}/>);
    expect(html).toContain('Filtrar tarefas por tag');
    expect(html).toContain('Revisão de arte');
    expect(html).toContain('#B6A2F6');
    expect(html).toContain('Equipe');
    expect(html).toContain('Abrir detalhes da tarefa');
  });
  it('does not show an unnecessary tag selector when no tag exists',()=>{
    const html=renderToStaticMarkup(<TaskBoard tasks={[{...task,tags:[]}]}/>);
    expect(html).not.toContain('Filtrar tarefas por tag');
    expect(html).toContain(task.title);
  });
});
