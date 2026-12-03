import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {TaskTagsCard} from './TaskTagsCard';

vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));

const props={
  taskId:'55c48c68-2b90-4ec5-81b5-7de485c62ecb',
  tags:[
    {id:'a',name:'Revisão',color:'#B6A2F6'},
    {id:'b',name:'Urgente',color:'#FF6E91'}
  ],
  assignedIds:['a'],canEdit:true
};
describe('TaskTagsCard',()=>{
  it('renderiza etiquetas coloridas e permite criar nova etiqueta na própria ficha',()=>{
    const html=renderToStaticMarkup(<TaskTagsCard {...props}/>);
    expect(html).toContain('Tags');
    expect(html).toContain('Revisão');
    expect(html).toContain('#B6A2F6');
    expect(html).toContain('Criar tag');
    expect(html).toContain('Adicionar tag existente');
    expect(html).toContain('Remover tag Revisão');
  });
  it('não exibe edição para quem só pode consultar a tarefa',()=>{
    const html=renderToStaticMarkup(<TaskTagsCard {...props} canEdit={false}/>);
    expect(html).toContain('Revisão');
    expect(html).not.toContain('Criar tag');
    expect(html).not.toContain('Remover tag Revisão');
  });
});
