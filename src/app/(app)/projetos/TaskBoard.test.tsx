import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {TaskBoard,type KTask} from './TaskBoard';

vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock('./actions',()=>({moveTask:vi.fn()}));
vi.mock('./task-quick-edit-actions',()=>({updateTaskFromCard:vi.fn()}));

const links={
  status:'/projetos?view=kanban&board=status',
  person:'/projetos?view=kanban&board=person',
};
const people=[{id:'p1',name:'Ana Martins'},{id:'p2',name:'Bruno Costa'}];

const base:KTask={
  id:'t1',title:'Criar layout do carrossel',task_number:27,
  status:'em_andamento',priority:'alta',
  due_on:'2026-12-04',assignee_id:'p1',assignee:'Ana Martins',
  assignees:['Bruno Costa'],contacts:[],
  client:'Muvens',project:'Marketing',out_of_scope:false,late:false,
  starts_on:null,review_due_on:null,changes_due_on:null,
  area:'social_media',origin:'interno',project_id:'project-1',client_wait_days:0,
};
const metrics={
  t1:{checklistDone:2,checklistTotal:4,recordedMinutes:135,timeEntries:2},
  t2:{checklistDone:0,checklistTotal:0,recordedMinutes:0,timeEntries:0},
  t3:{checklistDone:0,checklistTotal:2,recordedMinutes:30,timeEntries:1},
};
const tasks=[
  base,
  {...base,id:'t2',title:'Revisar redação',assignee_id:'p2',assignee:'Bruno Costa',assignees:[],status:'a_fazer'},
  {...base,id:'t3',title:'Preparar referências',assignee_id:null,assignee:null,assignees:[],status:'a_fazer',late:true}
];

describe('task board UX',()=>{
  it('groups visible columns by main assignee, with status badges and dynamic team',()=>{
    const html=renderToStaticMarkup(<TaskBoard tasks={tasks} people={people} metrics={metrics} canWrite={true}
      grouping="person" links={links}/>);
    expect(html).toContain('Por responsável');
    expect(html).toContain('Ana Martins');
    expect(html).toContain('Bruno Costa');
    expect(html).toContain('Sem responsável');
    expect(html).toContain('Revisar redação');
    expect(html).toContain('Preparar referências');
    expect(html).toContain('Em andamento');
    expect(html).toContain('Abrir tarefa e gerenciar responsáveis');
    expect(html).not.toContain('Mover para outra etapa');
    expect(html).toContain('board=person');
  });
  it('retains status movement in the existing board for authorized staff',()=>{
    const html=renderToStaticMarkup(<TaskBoard tasks={tasks} people={people} metrics={metrics} canWrite={true}
      grouping="status" links={links}/>);
    expect(html).toContain('A fazer');
    expect(html).toContain('Em andamento');
    expect(html).toContain('Mover para outra etapa');
    expect(html).toContain('Nova etapa');
    expect(html).toContain('board=status');
  });
  it('does not expose stage movement controls to read-only roles',()=>{
    const html=renderToStaticMarkup(<TaskBoard tasks={[base]} people={people} metrics={metrics} canWrite={false}
      grouping="status" links={links}/>);
    expect(html).toContain('Criar layout do carrossel');
    expect(html).not.toContain('Mover para outra etapa');
  });
  it('displays checklist progress and actual worklog minutes, not a running timer',()=>{
    const html=renderToStaticMarkup(<TaskBoard tasks={tasks} people={people} metrics={metrics} canWrite={true}
      grouping="person" links={links}/>);
    expect(html).toContain('Checklist 2/4');
    expect(html).toContain('50%');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('Horas registradas: 2h15');
    expect(html).toContain('Sem checklist');
    expect(html).toContain('Sem horas registradas');
    expect(html).toContain('Checklist 0/2');
    expect(html).not.toContain('Cronômetro');
  });
  it('does not display fabricated zero progress if metrics are inaccessible',()=>{
    const html=renderToStaticMarkup(<TaskBoard tasks={[base]} people={people} metrics={null} canWrite={true}
      grouping="status" links={links}/>);
    expect(html).toContain('Indicadores indisponíveis');
    expect(html).not.toContain('Sem horas registradas');
  });
  it('opens metadata editing from owner, deadline and priority when allowed',()=>{
    const html=renderToStaticMarkup(<TaskBoard tasks={[base]} people={people} metrics={metrics}
      canWrite={true} grouping="status" links={links}/>);
    expect(html).toContain('Editar prioridade de Criar layout do carrossel');
    expect(html).toContain('Editar responsável de Criar layout do carrossel');
    expect(html).toContain('Editar prazo de Criar layout do carrossel');
    expect(html).toContain('Editar responsável, prazo e prioridade');
  });
  it('does not enable inline changes for a read-only role or delivered work',()=>{
    const readonly=renderToStaticMarkup(<TaskBoard tasks={[base]} people={people} metrics={metrics}
      canWrite={false} grouping="status" links={links}/>);
    const delivered=renderToStaticMarkup(<TaskBoard tasks={[{...base,status:'entregue'}]} people={people}
      metrics={metrics} canWrite={true} grouping="status" links={links}/>);
    for(const html of [readonly,delivered]){
      expect(html).not.toContain('Editar rapidamente');
      expect(html).not.toContain('Editar prioridade de');
      expect(html).not.toContain('Editar prazo de');
    }
  });
  it('shows deadline and priority without inventing time-tracker values',()=>{
    const html=renderToStaticMarkup(<TaskBoard tasks={[base]} people={people} metrics={metrics} canWrite={true}
      grouping="person" links={links}/>);
    expect(html).toContain('Alta');
    expect(html).toContain('04');
    expect(html).toContain('AM');
    expect(html).not.toContain('00:00');
  });
});
