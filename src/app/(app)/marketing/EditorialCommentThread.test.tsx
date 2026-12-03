import {it,expect} from 'vitest';
import {renderToString} from 'react-dom/server';
import {EditorialCommentThread} from './EditorialCommentThread';

it('renders the editorial thread as an internal conversation, distinguishing own comments by author id',()=>{
  const comments=[
    {id:'1',author_id:'other',author_name:'Equipe',body:'Revisar a arte',created_at:'2026-12-02T14:00:00Z'},
    {id:'2',author_id:'me',author_name:'Jessica',body:'Arte revisada',created_at:'2026-12-02T14:03:00Z'}
  ];
  const markup=renderToString(<EditorialCommentThread viewerId="me" comments={comments}/>);
  expect(markup).toContain('Revisar a arte');
  expect(markup).toContain('Arte revisada');
  expect(markup).toContain('justify-start');
  expect(markup).toContain('justify-end');
  expect(markup).toContain('Você');
  expect(markup).toContain('Interno');
  expect(markup.indexOf('Revisar a arte')).toBeLessThan(markup.indexOf('Arte revisada'));
});
