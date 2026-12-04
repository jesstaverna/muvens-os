import {describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {taskIdForOverlay} from './TaskOverlayWorkspace';

vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn(),back:vi.fn()})}));

describe('Nova tarefa não deve virar ID inválido',()=>{
  it('mantém uma rota estática interceptada para criar tarefa sem 404',()=>{
    const route=readFileSync(join(process.cwd(),
      'src/app/(app)/projetos/@modal/(.)tarefas/nova/page.tsx'),'utf8');
    expect(route).toContain('NovaTarefa');
    expect(route).toContain('<NovaTarefa searchParams={searchParams}');
    expect(route).toContain('fullHref="/projetos/tarefas/nova"');
  });
  it('a interceptação global não interpreta nova como tarefa existente',()=>{
    expect(taskIdForOverlay('/projetos/tarefas/nova',
      'https://muvens-os.vercel.app/projetos')).toBeNull();
  });
});
