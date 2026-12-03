import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {TaskQuickEditor} from './TaskQuickEditor';

vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock('./task-quick-edit-actions',()=>({updateTaskFromCard:vi.fn()}));
const task={
  id:'2a0a9b5a-4fba-4efe-b879-32133c0202ad',status:'a_fazer',
  assignee_id:'d3018b31-b39b-4160-86d5-0b570880d188',
  assignee:'Ana Martins',due_on:'2026-12-04',priority:'alta' as const
};
const people=[
  {id:'d3018b31-b39b-4160-86d5-0b570880d188',name:'Ana Martins'},
  {id:'c397e34e-0742-43fb-9dbd-f1ee079f0ed3',name:'João Costa'}
];

describe('inline task editor controls',()=>{
  it('renders current values and dynamic staff without an extra task-page navigation',()=>{
    const html=renderToStaticMarkup(<TaskQuickEditor task={task} people={people}
      onClose={()=>{}} onSaved={()=>{}}/>);
    expect(html).toContain('Edição rápida da tarefa');
    expect(html).toContain('Responsável principal');
    expect(html).toContain('Ana Martins');
    expect(html).toContain('João Costa');
    expect(html).toContain('type="date"');
    expect(html).toContain('2026-12-04');
    expect(html).toContain('Prioridade');
    expect(html).toContain('demais participantes são mantidos');
    expect(html).toContain('Cancelar');
    expect(html).toContain('Salvar');
  });
  it('does not pretend an archived person is a selectable active teammate',()=>{
    const html=renderToStaticMarkup(<TaskQuickEditor task={task} people={[]}
      onClose={()=>{}} onSaved={()=>{}}/>);
    expect(html).toContain('indisponível');
    expect(html).toContain('disabled=""');
    expect(html).toContain('Sem responsável');
  });
});
