import {describe,expect,it} from 'vitest';
import config from '../../../next.config';

describe('Segurança da janela contextual das tarefas',()=>{
  it('permite iframe apenas na rota de ficha de tarefa do próprio domínio',async()=>{
    const rules=await config.headers?.();
    expect(rules).toBeDefined();
    const general=rules?.find(rule=>rule.source==='/(.*)');
    const task=rules?.find(rule=>rule.source==='/projetos/tarefas/:id');
    expect(general?.headers).toContainEqual({key:'X-Frame-Options',value:'DENY'});
    expect(task?.headers).toContainEqual({key:'X-Frame-Options',value:'SAMEORIGIN'});
    expect(task?.headers).toContainEqual({key:'Content-Security-Policy',value:"frame-ancestors 'self'"});
  });
});
