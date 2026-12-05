import {DetailOverlay} from '@/components/DetailOverlay';
import NovaTarefa from '../../../tarefas/nova/page';

/**
 * A rota estática "nova" precisa ter uma interceptação própria.
 * Sem isso, o segmento dinâmico (.)tarefas/[id] recebe "nova" como ID,
 * lança notFound() e mostra 404 quando o usuário clica em Nova tarefa.
 *
 * Mantemos o quadro de Projetos montado atrás do formulário.
 */
export default function InterceptedNewTask({
  searchParams,
}:{
  searchParams:Promise<{project?:string;mode?:string}>;
}){
  return <DetailOverlay
    title="Nova tarefa"
    eyebrow="Tarefas"
    subtitle="Crie uma tarefa sem sair do painel"
    fullHref="/projetos/tarefas/nova"
    panelClassName="sm:h-[90dvh] sm:w-[86vw] sm:max-w-[1120px]"
    backdropClassName="bg-black/55 backdrop-blur-[4px]">
    <NovaTarefa searchParams={searchParams}/>
  </DetailOverlay>;
}
