import type {ReactNode} from 'react';

/** O quadro permanece montado enquanto a ficha é interceptada em @modal. */
export default function ProjectsLayout({children,modal}:{children:ReactNode;modal:ReactNode}){
  return <>{children}{modal}</>;
}
