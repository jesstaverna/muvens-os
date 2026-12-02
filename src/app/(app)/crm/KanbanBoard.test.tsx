import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {KanbanBoard,type KLead} from './KanbanBoard';

vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock('./actions',()=>({moveLead:vi.fn()}));

const leads:KLead[]=[
  {id:'6c9421a0-7f21-40f7-8ee3-ebcefc18fd6c',name:'Lead Alpha',company:'Alpha Contábil',
    potential_value:4500,owner:'Pessoa A',stage_id:'first',
    daysSinceContact:4,stale:true,origin:'sites'},
  {id:'437162c7-f1d6-4681-a81d-64c010c56143',name:'Lead Beta',company:null,
    potential_value:0,owner:null,stage_id:'new',
    daysSinceContact:0,stale:false,origin:null},
];
const stages=[
  {id:'new',name:'Novo lead',kind:'open' as const},
  {id:'first',name:'Primeiro contato',kind:'open' as const}
];

describe('CRM modal card links',()=>{
  it('makes card content open the contextual lead detail without losing stage controls',()=>{
    const html=renderToStaticMarkup(<KanbanBoard stages={stages} leads={leads}
      modalFilters={{from:'kanban',origin:'sites'}}/>);
    expect(html).toContain('Abrir detalhes do lead Lead Alpha');
    expect(html).toContain('/crm/'+leads[0].id+'?from=kanban');
    expect(html).toContain('origin=sites');
    expect(html).toContain('Primeiro contato');
    expect(html).toContain('Mover');
    expect(html).toContain('Abrir detalhes do lead Lead Beta');
  });
  it('renders open and closed lead cards without needing navigation',()=>{
    const html=renderToStaticMarkup(<KanbanBoard stages={stages} leads={leads}
      modalFilters={{from:'kanban'}}/>);
    expect(html).toContain('Lead Alpha');
    expect(html).toContain('Lead Beta');
    expect(html).toContain('Sem responsável');
    expect(html).toContain('Sem contato há 4 dias');
  });
});
