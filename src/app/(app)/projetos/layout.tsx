import type {ReactNode} from 'react';
import {TaskOverlayWorkspace} from './TaskOverlayWorkspace';

/** O painel continua montado enquanto a ficha de tarefa abre sobre ele. */
export default function ProjectsLayout({children,modal}:{children:ReactNode;modal:ReactNode}){
  return <TaskOverlayWorkspace modal={modal}>{children}</TaskOverlayWorkspace>;
}
