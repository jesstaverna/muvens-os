import {ClipboardList,LoaderCircle} from 'lucide-react';

/** Mantém o dashboard ao fundo durante o carregamento da tarefa. */
export default function TaskOverlayLoading(){
  return <div className="fixed inset-0 z-[90] flex items-center justify-center p-0 sm:p-4"
    aria-live="polite" aria-busy="true">
    <div className="absolute inset-0 bg-black/75 backdrop-blur-[6px]" aria-hidden="true"/>
    <div className="relative z-10 flex h-[100dvh] w-full max-w-[1080px] flex-col overflow-hidden border border-line bg-surface shadow-2xl sm:h-[min(92dvh,940px)] sm:rounded-2xl">
      <div className="flex items-center gap-2 border-b border-line p-4">
        <ClipboardList className="h-4 w-4 text-lime" aria-hidden/>
        <div className="h-4 w-44 animate-pulse rounded bg-subtle"/>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-sm text-muted" role="status">
        <LoaderCircle className="h-5 w-5 animate-spin text-lime" aria-hidden/>
        Carregando tarefa...
      </div>
    </div>
  </div>;
}
