import type {ReactNode} from 'react';

/** Rotas interceptadas continuam disponíveis; o overlay de cliques é global no AppShell. */
export default function ProjectsLayout({children,modal}:{children:ReactNode;modal:ReactNode}){
  return <>{children}{modal}</>;
}
