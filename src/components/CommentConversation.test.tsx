import {it,expect} from 'vitest';
import {renderToString} from 'react-dom/server';
import {CommentConversation,commentIdentity,type ConversationComment} from './CommentConversation';
const c:ConversationComment={id:'1',author_id:'a',body:'Minha mensagem',created_at:'2026-11-30T13:00:00Z',from_client:false,client_visible:false,author:{full_name:'Pessoa A'}};
it('identifies authors by ID, not name, and displays visibility',()=>{expect(commentIdentity(c,'a')).toMatchObject({mine:true,name:'Você',visibility:'Interno'});expect(commentIdentity({...c,author_id:'b'},'a').mine).toBe(false);expect(commentIdentity({...c,author_id:null},'a').mine).toBe(false);expect(commentIdentity({...c,from_client:true,client_visible:true},'b').visibility).toBe('Cliente');});
it('renders oldest first and keeps own/other alignment',()=>{const h=renderToString(<CommentConversation viewerId="a" comments={[{...c,id:'2',author_id:'b',body:'Resposta da equipe',created_at:'2026-11-30T13:01:00Z'},c]}/>);expect(h.indexOf('Minha mensagem')).toBeLessThan(h.indexOf('Resposta da equipe'));expect(h).toContain('justify-end');expect(h).toContain('justify-start');expect(h).toContain('Interno');});
it('shows staff activity with actor between messages in chronological order',()=>{
 const h=renderToString(<CommentConversation viewerId="a" comments={[{...c,id:'2',body:'Depois',created_at:'2026-11-30T13:02:00Z'},c]} activities={[{id:'e',created_at:'2026-11-30T13:01:00Z',actor:{full_name:'Jessica'},description:'Moveu a tarefa: A fazer → Em andamento'}]}/>);
 expect(h.indexOf('Minha mensagem')).toBeLessThan(h.indexOf('Atividade do sistema'));
 expect(h.indexOf('Atividade do sistema')).toBeLessThan(h.indexOf('Depois'));
 expect(h).toContain('Jessica');expect(h).toContain('Moveu a tarefa');
});

it('renders numeric database event IDs with identical timestamps without crashing',()=>{
 const h=renderToString(<CommentConversation viewerId="a" comments={[c]} activities={[{id:10,created_at:c.created_at,description:'Segundo evento'},{id:2,created_at:c.created_at,description:'Primeiro evento'}]}/>);
 expect(h.indexOf('Primeiro evento')).toBeLessThan(h.indexOf('Segundo evento'));
});
