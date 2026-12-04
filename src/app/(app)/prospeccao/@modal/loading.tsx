import {ClipboardList,LoaderCircle} from 'lucide-react';

/** Estado intermediário sem remover o dashboard que permanece ao fundo. */
export default function ProspectModalLoading(){
  return <div className="fixed inset-0 z-[90] flex items-center justify-center p-0 sm:p-4"
    aria-live="polite" aria-busy="true">
    <div aria-hidden="true" className="absolute inset-0 bg-black/75 backdrop-blur-[5px]"/>
    <div className="relative z-10 flex h-[100dvh] w-full flex-col overflow-hidden border border-line bg-surface shadow-2xl sm:h-[min(94dvh,1000px)] sm:w-[min(94vw,1080px)] sm:rounded-2xl">
      <div className="flex items-center gap-3 border-b border-line p-4 sm:p-5">
        <ClipboardList className="h-4 w-4 text-lime" aria-hidden/>
        <div className="h-4 w-40 animate-pulse rounded bg-subtle"/>
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-sm text-muted" role="status">
        <LoaderCircle className="h-6 w-6 animate-spin text-lime" aria-hidden/>
        Carregando detalhes do prospecto...
      </div>
    </div>
  </div>;
}
