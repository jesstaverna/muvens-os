import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {TaskDetailLayout} from './TaskDetailLayout';

describe('Detalhe da tarefa — nova navegação',()=>{
  it('apresenta as três abas e preserva as ações na lateral',()=>{
    const html=renderToStaticMarkup(
      <TaskDetailLayout taskId="task-123"
        description={<p>Briefing interno</p>}
        steps={<p>Checklist da tarefa</p>}
        comments={<p>Conversa da equipe</p>}
        sidebar={<button type="button">Mover etapa</button>}
        commentCount={3} stepCount={5} doneCount={2}/>
    );
    expect(html.match(/role="tab"/g)).toHaveLength(3);
    expect(html.match(/role="tabpanel"/g)).toHaveLength(3);
    expect(html).toContain('Descrição');
    expect(html).toContain('Etapas');
    expect(html).toContain('Comentários');
    expect(html).toContain('2/5');
    expect(html).toContain('Mover etapa');
    expect(html).toContain('Briefing interno');
    expect(html).toContain('Conversa da equipe');
    expect(html).toContain('aria-selected="true"');
  });
});
