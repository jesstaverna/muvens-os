import {LoaderCircle} from 'lucide-react';

/** O quadro original permanece sob a mesma camada enquanto a ficha carrega. */
export default function TaskModalLoading(){
  return <div className="fixed inset-0 z-[110] flex items-center justify-center p-0 sm:p-3 lg:p-5"
    aria-busy="true" aria-live="polite">
    <div aria-hidden="true" className="absolute inset-0 bg-black/75 backdrop-blur-[5px]"/>
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden border border-line bg-surface shadow-2xl sm:h-[94dvh] sm:w-[94vw] sm:max-w-[1440px] sm:rounded-2xl">
      <div className="border-b border-line px-5 py-4"><div className="h-5 w-52 animate-pulse rounded bg-subtle"/></div>
      <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-muted">
        <LoaderCircle className="h-6 w-6 animate-spin text-lime" aria-hidden/>
        Abrindo tarefa…
      </div>
    </div>
  </div>;
}
