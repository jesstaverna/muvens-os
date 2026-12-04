import type {ReactNode} from 'react';

/** A rota interceptada mantém o CRM atrás da ficha aberta. */
export default function CRMLayout({children,modal}:{children:ReactNode;modal:ReactNode}){
  return <>{children}{modal}</>;
}
