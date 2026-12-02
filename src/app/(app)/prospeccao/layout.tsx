import type {ReactNode} from 'react';

/**
 * Slot paralelo: o painel de prospecção permanece montado atrás do detalhe.
 * A navegação direta para /prospeccao/[id] continua usando a página completa.
 */
export default function ProspecçãoLayout({
  children,modal
}:{
  children:ReactNode;modal:ReactNode;
}){
  return <>{children}{modal}</>;
}
