/** Curadoria comercial da Muvens, não um ranking estatístico de demanda ou um score do Google Maps. */
export interface PriorityNiche{
  id:string;
  label:string;
  term:string;
  why:string;
  offer:string;
  focus:'principal'|'teste';
}
export const PRIORITY_NICHES:readonly PriorityNiche[]=[
  {
    id:'contabilidade',label:'Escritórios de contabilidade',term:'escritório de contabilidade',
    why:'Autoridade local e captação de empresas que procuram contador.',
    offer:'Site + SEO local + página de diagnóstico',focus:'principal'
  },
  {
    id:'advocacia',label:'Escritórios de advocacia',term:'escritório de advocacia',
    why:'Conteúdo de autoridade e estrutura clara de serviços, respeitando a OAB.',
    offer:'Site institucional + SEO de conteúdo',focus:'principal'
  },
  {
    id:'odontologia',label:'Clínicas odontológicas',term:'clínica odontológica',
    why:'Busca por serviços na cidade e necessidade de confiança antes do agendamento.',
    offer:'Site + presença local + jornada de agendamento',focus:'teste'
  },
  {
    id:'estetica',label:'Clínicas de estética',term:'clínica de estética',
    why:'Apresentação dos serviços e conversão dos visitantes em agendamentos.',
    offer:'Landing page + campanhas + WhatsApp',focus:'teste'
  },
  {
    id:'imobiliarias',label:'Imobiliárias',term:'imobiliária',
    why:'Páginas de captação e acompanhamento de contatos para imóveis.',
    offer:'Landing pages + SEO + CRM',focus:'teste'
  },
  {
    id:'engenharia',label:'Empresas de engenharia',term:'empresa de engenharia',
    why:'Portfólio de projetos e geração de oportunidades B2B.',
    offer:'Site + portfólio + SEO B2B',focus:'teste'
  }
];
export const DEFAULT_NICHE_SEARCH_CITY='Curitiba';

/** Só prepara o formulário: clicar NÃO executa busca nem altera os registros. */
export function prepareNicheSearchHref(term:string,city=DEFAULT_NICHE_SEARCH_CITY):string{
  const q=new URLSearchParams({
    tab:'radar',nicheSug:term.slice(0,80),citySug:city.slice(0,80)
  });
  return '/prospeccao?'+q.toString()+'#buscar-empresas';
}

export function matchingPriorityNiche(term:string|undefined):boolean{
  return PRIORITY_NICHES.some(n=>n.term===term);
}
