import type {ReactNode} from 'react';

/** Slot da ficha contextual: o quadro/lista/calendário permanece montado atrás. */
export default function ProjetosLayout({children,modal}:{children:ReactNode;modal:ReactNode}){
  return <>{children}{modal}</>;
}
