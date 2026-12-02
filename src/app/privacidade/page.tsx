import { PublicShell, H, P, L } from '@/components/PublicShell';
import { getLegalCompany, LEGAL_UPDATED_AT } from '@/lib/legal';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: { absolute: 'Política de Privacidade — Muvens OS' },
  description: 'Como o Muvens OS, sistema de gestão da Muvens Agência, coleta, usa, armazena e protege dados pessoais e dados obtidos por APIs de terceiros (LGPD e Google API Services User Data Policy).',
  robots: { index: true, follow: true },
  alternates: { canonical: '/privacidade' },
};

/** Política de privacidade pública do Muvens OS. Descreve apenas práticas existentes no sistema; dados cadastrais da empresa só aparecem se estiverem configurados. */
export default async function Privacidade() {
  const c = await getLegalCompany();
  return (
    <PublicShell>
      <h1 className="text-3xl font-semibold tracking-tight">Política de Privacidade</h1>
      <p className="mt-2 text-sm text-neutral-500">Muvens OS · Última atualização: {LEGAL_UPDATED_AT}</p>
      <P>Esta política explica como a <strong>{c.name}</strong> trata dados pessoais e dados obtidos de serviços de terceiros por meio do <strong>Muvens OS</strong>, sistema de gestão interna da agência (comercial, CRM, prospecção, marketing, financeiro e inteligência de mercado), em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, LGPD).</P>

      <H>1. Quem é o controlador dos dados</H>
      <P><strong>{c.name}</strong>{c.document ? `, CNPJ ${c.document}` : ''}{c.address ? `, ${c.address}` : ''}. Canal de atendimento sobre privacidade e proteção de dados: <a className="underline" href={`mailto:${c.email}`}><strong>{c.email}</strong></a>.</P>

      <H>2. Quais dados tratamos</H>
      <L items={[
        'Equipe e usuários do sistema: nome, e-mail, perfil de acesso e registros de auditoria das alterações feitas na plataforma. A autenticação é feita por e-mail e senha pelo Supabase Auth; não guardamos a senha em texto aberto.',
        'Clientes e portal do cliente: dados cadastrais e de contato, projetos, aprovações, contratos, documentos e comprovantes financeiros enviados à plataforma.',
        'CRM e leads: nome, e-mail, telefone/WhatsApp, empresa, site, perfis em redes sociais e respostas informadas em formulários do site, páginas de diagnóstico, formulários de qualificação e anúncios de geração de leads (Meta Lead Ads), incluindo a origem da campanha (atribuição).',
        'Prospecção comercial B2B: dados comerciais públicos de empresas, como nome, segmento, endereço, telefone, site e avaliações obtidos pela Google Places API, além de análises técnicas do site da própria empresa (por exemplo, velocidade, via Google PageSpeed).',
        'Instagram e Meta: conteúdos, métricas, comentários e mensagens diretas recebidas pelas contas comerciais da Muvens e da Guria do Design conectadas à plataforma, e dados de desempenho de contas de anúncios Meta Ads acessados em modo de leitura.',
        'Inteligência de Mercado (Google Ads): métricas agregadas de planejamento de palavras-chave, como volume médio de buscas, nível de concorrência e faixa de lance, por nicho e município. Não são dados pessoais de usuários do Google.',
        'Registros de contato: e-mails enviados, aberturas do diagnóstico, pedidos de descadastro e histórico de atendimento.',
      ]} />

      <H>3. Para que usamos os dados</H>
      <L items={[
        'Operar a gestão interna da agência: CRM, propostas, contratos, projetos, calendário editorial, financeiro e portal do cliente.',
        'Responder a pedidos de contato, enviar diagnósticos de presença digital e apresentar serviços.',
        'Prospecção comercial entre empresas (B2B), com identificação do remetente e link de descadastro em cada e-mail.',
        'Inteligência de mercado: apoiar decisões internas sobre nichos, regiões e campanhas com base em métricas agregadas de busca.',
        'Gerir publicações, respostas e análises do Instagram e relatórios de anúncios dos perfis da própria agência.',
        'Segurança, prevenção a fraudes e cumprimento de obrigações legais e contratuais.',
      ]} />

      <H>4. Bases legais</H>
      <L items={[
        'Consentimento (art. 7º, I), quando você preenche um formulário e concorda em ser contatado.',
        'Legítimo interesse (art. 7º, IX), para contatos comerciais com empresas a partir de dados comerciais públicos, de forma proporcional e com opção de oposição.',
        'Execução de contrato e procedimentos preliminares (art. 7º, V), para elaborar propostas e prestar os serviços contratados.',
        'Cumprimento de obrigação legal ou regulatória (art. 7º, II) e exercício regular de direitos (art. 7º, VI), quando aplicável.',
      ]} />

      <H>5. Integrações com serviços de terceiros</H>
      <P>O Muvens OS se conecta apenas aos serviços listados abaixo e para as finalidades indicadas. Cada integração só acessa o que é necessário à sua função.</P>
      <L items={[
        'Google Ads API: conector exclusivamente de consulta. Usamos a credencial OAuth da conta Google Ads da própria agência para consultar métricas históricas de palavras-chave (planejamento de palavras-chave). O sistema não cria nem altera campanhas, lances, orçamentos ou configurações e não compra mídia.',
        'Google Places API e Google PageSpeed: busca de dados comerciais públicos de empresas e medição de velocidade de sites para a prospecção.',
        'Meta (Instagram Graph API, Meta Ads e Lead Ads): leitura de métricas e de contas de anúncios, recebimento de mensagens e comentários por webhook, respostas e publicações nos perfis da agência, e recebimento de leads de formulários de anúncios.',
        'Supabase: banco de dados, autenticação e armazenamento de arquivos. Vercel: hospedagem e execução das rotinas agendadas. Resend: envio de e-mails transacionais e comerciais. Ferramentas de automação (por exemplo, Make, Zapier ou n8n) podem entregar leads de anúncios ao nosso webhook, quando configuradas.',
      ]} />
      <P>Não vendemos dados pessoais e não os usamos para publicidade de terceiros. Alguns fornecedores armazenam dados em servidores fora do Brasil; nesses casos, adotamos as salvaguardas previstas na LGPD. Também podemos compartilhar dados quando a lei ou uma autoridade exigir.</P>

      <H>6. Dados obtidos por APIs e Política de Dados do Usuário dos Serviços de API do Google</H>
      <P>O uso e a transferência, para qualquer outro aplicativo, de informações recebidas das APIs do Google pelo Muvens OS obedecerão à <a className="underline" href="https://developers.google.com/terms/api-services-user-data-policy" rel="noopener noreferrer" target="_blank">Política de Dados do Usuário dos Serviços de API do Google</a>, incluindo os requisitos de Uso Limitado (Limited Use). Em especial:</P>
      <L items={[
        'Uso permitido: os dados do Google Ads são usados somente para fornecer e melhorar a função visível ao usuário no Muvens OS, a Inteligência de Mercado.',
        'Sem transferência: não transferimos nem vendemos dados obtidos das APIs do Google a terceiros, exceto quando necessário para operar a função (por exemplo, o provedor de banco de dados que a hospeda), para cumprir a lei ou em caso de reorganização societária com aviso aos interessados.',
        'Sem publicidade: não usamos esses dados para veicular anúncios, inclusive anúncios personalizados ou baseados em interesses, nem para determinar capacidade de crédito ou para empréstimos.',
        'Sem leitura humana indevida: pessoas só acessam esses dados com autorização do titular da conta, por segurança e prevenção de abusos, para cumprir a lei ou quando forem dados agregados e usados internamente para operações da agência.',
        'Sem treinamento de IA: não usamos dados das APIs do Google para desenvolver, melhorar ou treinar modelos de IA ou de aprendizado de máquina generalizados.',
      ]} />
      <P>Os dados do Google Ads tratados hoje são métricas agregadas de busca por nicho e município e o código da moeda da conta; o sistema não coleta dados pessoais de usuários finais do Google por essa integração. Dados do Google Places e do PageSpeed seguem os termos de cada API; cópias de endereço, telefone, site e link do Google Maps de prospectos ainda não trabalhados são apagadas automaticamente após 30 dias.</P>

      <H>7. Credenciais OAuth e tokens de acesso</H>
      <L items={[
        'Armazenamento: client ID, client secret, refresh token e chaves de API ficam apenas em variáveis de ambiente protegidas no servidor (Vercel). Não são enviados ao navegador, não são exibidos na interface e não são gravados no banco de dados da aplicação nem em arquivos do repositório.',
        'Uso: o refresh token é trocado por um token de acesso de curta duração somente no servidor, no momento da consulta, e é usado apenas para as chamadas descritas nesta política.',
        'Proteção: o acesso às configurações do projeto é restrito a administradores da Muvens e as rotinas agendadas exigem segredo de autenticação.',
        'Revogação: a autorização pode ser revogada a qualquer momento na página de permissões da conta Google (myaccount.google.com/permissions) ou nas configurações de integrações do Meta. Ao ser revogada, a integração para de funcionar e removemos a credencial correspondente do ambiente. Você também pode pedir a revogação e a exclusão dos dados pelo canal de atendimento abaixo.',
      ]} />

      <H>8. Retenção e exclusão</H>
      <P>Mantemos os dados pelo tempo necessário para cumprir as finalidades desta política e as obrigações legais. Dados de prospecção vindos do Google Maps e não trabalhados são apagados após 30 dias, como indicado acima. Mediante pedido de exclusão ou descadastro, deixamos de contatar a pessoa e eliminamos ou anonimizamos seus dados, exceto os que precisarmos guardar por obrigação legal, para defesa em processos ou para registrar o pedido de não contato (lista de supressão). Ao encerrar uma integração, os dados dela obtidos podem ser excluídos mediante solicitação.</P>

      <H>9. Seus direitos</H>
      <P>Nos termos do art. 18 da LGPD, você pode solicitar confirmação do tratamento e acesso aos dados; correção de dados incompletos ou desatualizados; anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade; portabilidade; informação sobre compartilhamentos; revogação do consentimento; e oposição a tratamentos baseados em legítimo interesse. Escreva para <a className="underline" href={`mailto:${c.email}`}><strong>{c.email}</strong></a>. Também é possível apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD).</P>

      <H>10. Segurança e controle de acesso</H>
      <L items={[
        'Autenticação obrigatória na área da equipe; perfis de acesso (administrador, comercial, financeiro, designer e cliente) limitam o que cada pessoa vê.',
        'Segurança em nível de linha (RLS) no banco de dados, com acesso anônimo sem permissão direta às tabelas.',
        'Registro de auditoria das alterações em tabelas sensíveis e arquivos financeiros em armazenamento privado, acessados por links assinados de curta duração.',
        'Conexão criptografada (HTTPS com HSTS) e cabeçalhos de segurança nas páginas.',
        'Webhooks e rotinas agendadas autenticados por assinatura ou segredo.',
      ]} />
      <P>Nenhum sistema é totalmente imune a falhas. Em caso de incidente relevante, comunicaremos os titulares e a ANPD conforme a lei.</P>

      <H>11. Cookies</H>
      <P>As páginas públicas não usam cookies de publicidade ou rastreamento. A área logada usa apenas cookies essenciais de autenticação e a preferência de tema (claro/escuro) armazenada no navegador.</P>

      <H>12. Alterações desta política</H>
      <P>Podemos atualizar esta política para refletir mudanças no sistema ou na lei. A data da última atualização fica no topo desta página.</P>

      <p className="mt-10 border-t border-neutral-300 pt-4 text-sm text-neutral-500">Dúvidas ou solicitações sobre privacidade: {c.email}</p>
    </PublicShell>
  );
}
