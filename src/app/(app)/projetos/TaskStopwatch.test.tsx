import {describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {TaskStopwatch} from './TaskStopwatch';

vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock('./actions',()=>({logTimeInline:vi.fn()}));

describe('Cronômetro da tarefa',()=>{
  const base={taskId:'3dc42b0f-cfeb-4082-82cd-b4f259ac5a15',loggedMinutes:95};
  it('mostra iniciar, pausar e registrar só por ação explícita',()=>{
    const html=renderToStaticMarkup(<TaskStopwatch {...base} canEdit/>);
    expect(html).toContain('Cronômetro');
    expect(html).toContain('00:00:00');
    expect(html).toContain('1h35');
    expect(html).toContain('Iniciar');
    expect(html).toContain('Registrar');
    expect(html).toContain('nada é lançado automaticamente');
  });
  it('não permite iniciar ou registrar para quem só lê',()=>{
    const html=renderToStaticMarkup(<TaskStopwatch {...base} canEdit={false}/>);
    expect(html).toContain('Registrado: 1h35');
    expect(html).not.toContain('>Iniciar</button>');
    expect(html).not.toContain('>Registrar</button>');
  });
});
