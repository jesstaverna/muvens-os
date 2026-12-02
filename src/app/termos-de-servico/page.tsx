import Link from 'next/link';
import { PublicShell, H, P, L } from '@/components/PublicShell';
import { getLegalCompany, LEGAL_UPDATED_AT } from '@/lib/legal';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: { absolute: 'Termos de Serviço — Muvens OS' },
  description: 'Condições de acesso e uso do Muvens OS, sistema de gestão interna da Muvens Agência.',
  robots: { index: true, follow: true },
  alternates: { canonical: '/termos-de-servico' },
};

export default async function TermosDeServico() {
  const c = await getLegalCompany();
  return (
    <PublicShell>
      <h1 className="text-3xl font-semibold tracking-tight">Termos de Serviço</h1>
      <p className="mt-2 text-sm text-neutral-500">Muvens OS · Última atualização: {LEGAL_UPDATED_AT}</p>
      <P>Estes termos regulam o acesso e o uso do <strong>Muvens OS</strong>, operado por <strong>{c.name}</strong>{c.document ? ` (CNPJ ${c.document})` : ''}. Ao acessar a plataforma, você declara ter lido e concordado com eles e com a <Link className="underline" href="/privacidade">Política de Privacidade</Link>.</P>

      <H>1. Finalidade do Muvens OS</H>
      <P>O Muvens OS é uma ferramenta de gestão interna da Muvens Agência. Reúne CRM e prospecção comercial, propostas e contratos, projetos e portal do cliente, calendário editorial e integração com Instagram e Meta Ads, financeiro e inteligência de mercado. Não é um produto oferecido ao público em geral: o acesso é restrito a pessoas autorizadas pela agência.</P>

      <H>2. Condições de acesso e utilização</H>
      <L items={[
        'O acesso é concedido pela administração da Muvens, por convite, com perfil de permissões definido para cada usuário. Não há cadastro aberto.',
        'Cada usuário deve manter suas credenciais em sigilo, não compartilhá-las e avisar imediatamente em caso de suspeita de uso indevido.',
        'É proibido tentar burlar controles de acesso, acessar dados fora do seu perfil, sobrecarregar o sistema ou usá-lo para fins ilícitos.',
        'A plataforma é fornecida no estado em que se encontra, podendo passar por manutenções, atualizações e indisponibilidades temporárias.',
      ]} />

      <H>3. Responsabilidades de usuários e administradores</H>
      <L items={[
        'Usuários respondem pelas ações realizadas com suas credenciais, pela veracidade dos dados que registram e pelo uso das informações apenas para as atividades da agência e de seus clientes.',
        'Administradores respondem por conceder, revisar e revogar acessos, por configurar as integrações e por manter as credenciais e variáveis de ambiente em segurança.',
        'Quem inserir dados pessoais de terceiros na plataforma deve ter base legal para isso, nos termos da LGPD.',
      ]} />

      <H>4. Integrações com plataformas de terceiros</H>
      <P>O Muvens OS se integra a serviços como Google (Ads, Places e PageSpeed), Meta (Instagram, Meta Ads e Lead Ads), Supabase, Vercel e Resend. O uso dessas integrações também está sujeito aos termos e políticas de cada plataforma, que podem mudar, limitar ou encerrar funcionalidades a qualquer momento. A Muvens não controla esses serviços e não garante sua disponibilidade. A integração com o Google Ads é somente de consulta e segue a Política de Dados do Usuário dos Serviços de API do Google, incluindo os requisitos de Uso Limitado, conforme detalhado na Política de Privacidade. A autorização concedida a qualquer plataforma pode ser revogada a qualquer momento.</P>

      <H>5. Prospecção, automações e inteligência artificial</H>
      <L items={[
        'Mensagens de prospecção são direcionadas a empresas (B2B), identificam o remetente e trazem link de descadastro. Pedidos de não contato são registrados e respeitados.',
        'Automações, rotinas agendadas, respostas automáticas e publicações programadas executam regras definidas pela equipe, que continua responsável pelo seu conteúdo, configuração e resultado, e deve respeitar as políticas das plataformas envolvidas (por exemplo, as regras de mensagens e de publicação do Instagram e do WhatsApp).',
        'As pontuações, classificações e análises do sistema hoje são geradas por regras internas e dados de APIs. Caso recursos de inteligência artificial generativa passem a ser usados, a equipe deve revisar o conteúdo antes de enviá-lo ou publicá-lo, e a Política de Privacidade será atualizada.',
      ]} />

      <H>6. Propriedade intelectual</H>
      <P>O código, o design, a marca Muvens e os modelos do sistema pertencem à Muvens Agência ou a seus licenciantes. Conteúdos, marcas, materiais e dados de clientes continuam pertencendo aos respectivos titulares, e a agência os utiliza apenas para prestar os serviços contratados. Nenhuma licença é concedida além do uso autorizado da plataforma.</P>

      <H>7. Confidencialidade e proteção de dados</H>
      <P>Informações de clientes, propostas, contratos, valores, leads e credenciais acessadas pela plataforma são confidenciais e não podem ser divulgadas ou usadas fora das finalidades da agência. O tratamento de dados pessoais segue a LGPD e a <Link className="underline" href="/privacidade">Política de Privacidade</Link>. Essa obrigação subsiste após o encerramento do acesso.</P>

      <H>8. Limitações das análises e recomendações automatizadas</H>
      <P>Diagnósticos, pontuações de prospectos, estimativas de volume de busca, faixas de lance e demais análises ou sugestões do sistema são apoios à decisão e dependem da qualidade e da atualização dos dados das fontes. Não constituem garantia de resultado, de vendas, de posição em buscas ou de retorno de campanhas, nem aconselhamento jurídico, contábil ou financeiro. A decisão final é sempre de uma pessoa da equipe.</P>

      <H>9. Custos de serviços e APIs de terceiros</H>
      <P>Algumas integrações (por exemplo, APIs do Google e da Meta, envio de e-mail, hospedagem e banco de dados) podem gerar custos cobrados diretamente pelos fornecedores. A ativação de novas integrações pagas depende de autorização da administração. A Muvens não se responsabiliza por cobranças decorrentes de uso indevido das credenciais por quem não for autorizado.</P>

      <H>10. Suspensão e encerramento de acesso</H>
      <P>A administração pode suspender ou encerrar o acesso de qualquer usuário, a qualquer momento, em caso de descumprimento destes termos, risco à segurança, fim do vínculo com a agência ou por conveniência operacional. Ao encerrar, os dados da conta seguem as regras de retenção da Política de Privacidade.</P>

      <H>11. Legislação aplicável</H>
      <P>Estes termos são regidos pelas leis da República Federativa do Brasil. Fica eleito o foro da comarca de Curitiba/PR para dirimir controvérsias, ressalvados os direitos do consumidor, quando aplicáveis.</P>

      <H>12. Alterações e contato</H>
      <P>Podemos atualizar estes termos; a data da última atualização fica no topo desta página. Dúvidas, solicitações de acesso ou questões jurídicas: <a className="underline" href={`mailto:${c.email}`}><strong>{c.email}</strong></a>{c.address ? ` · ${c.address}` : ''}.</P>
    </PublicShell>
  );
}
