import {validDay,validTime} from './editorial';

type PublicationMode='manual'|'automatic';
export type PreparedSettings={
  publication_mode:PublicationMode;
  scheduled_at:string|null;
  caption:string;
};
export type EditablePublicationState={
  state:string;
  armed_at?:string|null;
  claimed_at?:string|null;
  container_id?:string|null;
  published_media_id?:string|null;
  child_container_ids?:string[]|null;
};

/** Draft-only editing: never changes a publication already claimed, armed or sent to Meta. */
export function canEditPreparedPublication(q:EditablePublicationState):boolean{
  return q.state==='prepared'&&!q.armed_at&&!q.claimed_at
    &&!q.container_id&&!q.published_media_id
    &&!(q.child_container_ids?.length);
}

export function parsePreparedSettings(
  input:{mode:string;date?:string;time?:string;caption:string},
  now:Date=new Date()
):{ok:true;settings:PreparedSettings}|{ok:false;message:string}{
  const caption=input.caption?.trim()??'';
  if(!caption||caption.length>2200)return {ok:false,message:'A legenda deve conter de 1 a 2.200 caracteres.'};
  if(input.mode!=='manual'&&input.mode!=='automatic')
    return {ok:false,message:'Escolha publicação manual ou automática.'};
  if(input.mode==='manual')return {ok:true,settings:{publication_mode:'manual',scheduled_at:null,caption}};
  const date=input.date??'',time=input.time??'';
  if(!validDay(date)||!validTime(time))return {ok:false,message:'Informe data e horário válidos em Brasília.'};
  const when=new Date(date+'T'+time+':00-03:00');
  if(!Number.isFinite(when.getTime())||when.getTime()<=now.getTime())
    return {ok:false,message:'Escolha uma data e horário futuros.'};
  return {ok:true,settings:{publication_mode:'automatic',scheduled_at:when.toISOString(),caption}};
}

/** Presentation-only guidance. A failure is not proof that Meta did not publish. */
export function publicationStatusAdvice(state:string):string|null{
  switch(state){
    case 'failed':return 'Confira o erro e o histórico na Meta antes de qualquer nova tentativa. Esta fila não executa reenvio automático.';
    case 'uncertain':return 'Resultado externo não confirmado. Verifique a publicação diretamente na conta da Meta antes de qualquer correção.';
    case 'creating':return 'Preparação de mídia em andamento. Não edite ou duplique o registro enquanto a situação não for reconciliada.';
    case 'container_ready':return 'A mídia já foi preparada na Meta. Alterações de legenda ou horário exigem revisão do fluxo; edição bloqueada nesta etapa.';
    case 'publishing':return 'Envio em andamento. Não crie nova publicação até confirmar o resultado externo.';
    case 'published':return 'Publicação confirmada. A fila é mantida como histórico e não permite edição retroativa.';
    case 'cancelled':return 'Preparação cancelada. O registro foi preservado para auditoria e não será reativado automaticamente.';
    default:return null;
  }
}
