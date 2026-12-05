import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {TaskDetailLayout} from './TaskDetailLayout';

describe('Detalhe da tarefa — estrutura de sete abas',()=>{
  it('segue a organização da referência com todas as seções e coluna lateral',()=>{
    const html=renderToStaticMarkup(
      <TaskDetailLayout taskId="task-123"
        description={<p>Briefing interno</p>}
        comments={<p>Conversa da equipe</p>}
        checklist={<p>Etapas da produção</p>}
        hours={<p>Tempo registrado</p>}
        files={<p>Arquivos finais</p>}
        history={<p>Histórico de eventos</p>}
        approval={<p>Fluxo de aprovação</p>}
        sidebar={<button type="button">Editar atribuições</button>}
        commentCount={3} stepCount={5} doneCount={2} fileCount={4} historyCount={6}/>
    );
    expect(html.match(/role="tab"/g)).toHaveLength(7);
    expect(html.match(/role="tabpanel"/g)).toHaveLength(7);
    for(const label of ['Descrição','Comentários','Checklist','Horas','Arquivos','Histórico','Aprovação']){
      expect(html).toContain(label);
    }
    expect(html).toContain('2/5');
    expect(html).toContain('Editar atribuições');
    expect(html).toContain('Briefing interno');
    expect(html).toContain('Conversa da equipe');
    expect(html).toContain('Fluxo de aprovação');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('sticky top-0');
    expect(html).toContain('min-[900px]:grid-cols-');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('Detalhes e atribuições');
  });
});
