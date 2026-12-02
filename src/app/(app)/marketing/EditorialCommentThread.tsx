import { CommentConversation } from '@/components/CommentConversation';
import type { EditorialComment } from './editorial-comment-actions';

/** A mesma conversa visual de Projetos e Tarefas, sem alterar acesso ou visibilidade dos comentários. */
export function EditorialCommentThread({comments,viewerId}:{comments:EditorialComment[];viewerId:string}) {
  return <CommentConversation viewerId={viewerId} comments={comments.map(comment=>({
    id:comment.id,
    author_id:comment.author_id,
    body:comment.body,
    created_at:comment.created_at,
    from_client:false,
    client_visible:false,
    author:{full_name:comment.author_name}
  }))}/>;
}
