import {describe,it,expect,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {EditorialOwnerPicker,editorialOwnerName} from './EditorialOwnerPicker';

vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock('./editorial-owner-actions',()=>({assignEditorialOwner:vi.fn()}));

const people=[
  {id:'7908a290-651b-4b58-8ef5-9f5903a37000',name:'Equipe A'},
  {id:'ea238a61-20df-4687-a01d-4d3328ac3033',name:'Equipe B'},
];
const activityId='0f087748-fae9-4e07-a380-1dd6f90b0fe4';

describe('EditorialOwnerPicker',()=>{
  it('renderiza lista dinâmica para futuras pessoas da equipe',()=>{
    const html=renderToStaticMarkup(<EditorialOwnerPicker
      activityId={activityId} ownerId={people[0].id} people={people}
      canEdit={true} available={true}/>);
    expect(html).toContain('Responsável editorial');
    expect(html).toContain('Atribuir a uma pessoa');
    expect(html).toContain('Equipe A');
    expect(html).toContain('Equipe B');
    expect(html).toContain('Sem responsável');
    expect(html).toContain('value="'+people[1].id+'"');
  });
  it('protege seleção quando banco ainda não possui a coluna',()=>{
    const html=renderToStaticMarkup(<EditorialOwnerPicker
      activityId={activityId} ownerId={null} people={people}
      canEdit={true} available={false}/>);
    expect(html).not.toContain('<select');
    expect(html).toContain('após a atualização do banco editorial');
  });
  it('oculta edição para acesso de leitura',()=>{
    const html=renderToStaticMarkup(<EditorialOwnerPicker
      activityId={activityId} ownerId={people[1].id} people={people}
      canEdit={false}/>);
    expect(html).toContain('Equipe B');
    expect(html).not.toContain('<select');
  });
  it('identifica pessoas desativadas sem atribuí-las a outro integrante',()=>{
    expect(editorialOwnerName(people[0].id,people)).toBe('Equipe A');
    expect(editorialOwnerName(null,people)).toBe('Sem responsável');
    expect(editorialOwnerName('f70ff12c-b9a0-4420-a921-66be20a17ab1',people)).toBe('Integrante indisponível');
  });
});
