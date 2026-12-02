import type {ReactNode} from 'react';

/**
 * Componente compartilhado de filtros para as telas operacionais.
 * É um formulário GET para permitir URL compartilhável, voltar/avançar e
 * preservar filtros entre visualizações. Ações ficam com a própria página.
 */
export function FilterPanel({
  children,
  ariaLabel,
  className = '',
}:{
  children:ReactNode;
  ariaLabel:string;
  className?:string;
}){
  return <form method="get" role="search" aria-label={ariaLabel}
    className={'mb-5 rounded-2xl border border-line bg-surface p-3 sm:p-4 '+className}>
    {children}
  </form>;
}
