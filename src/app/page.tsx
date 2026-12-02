import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { PublicShell } from '@/components/PublicShell';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: { absolute: 'Muvens OS — Sistema de gestão da Muvens Agência' },
  description: 'Muvens OS é a plataforma de gestão interna da Muvens Agência: CRM, prospecção, marketing, financeiro e inteligência de mercado em um só lugar.',
  robots: { index: true, follow: true },
  alternates: { canonical: '/' },
};

const FEATURES = [
  ['CRM e prospecção', 'Funil comercial, leads de formulários e anúncios, prospecção B2B com diagnóstico da presença digital e descadastro em todo contato.'],
  ['Clientes e projetos', 'Cadastro, quadro de tarefas, aprovações, contratos e propostas, com portal para o cliente acompanhar entregas.'],
  ['Marketing e redes sociais', 'Calendário editorial, publicações e métricas do Instagram e relatórios de anúncios Meta Ads dos perfis da agência.'],
  ['Financeiro', 'Recebimentos, comprovantes e visão de caixa da operação.'],
  ['Inteligência de Mercado', 'Demanda de busca por nicho e cidade para orientar prospecção e planejamento de campanhas.'],
  ['Automações', 'Rotinas agendadas e alertas que mantêm o comercial e o conteúdo em dia, sempre sob revisão da equipe.'],
] as const;

export default async function Home() {
  const { data } = await (await createClient()).auth.getUser();
  if (data.user) redirect('/dashboard');
  return (
    <PublicShell wide>
      <main>
        <section className="bg-black text-white">
          <div className="mx-auto max-w-5xl px-5 py-16 sm:py-24">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#DCEA1E]">Muvens Agência</p>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Muvens OS: comercial, financeiro e criação da agência em um só lugar.</h1>
            <p className="mt-5 max-w-2xl text-lg text-white/70">Plataforma de gestão interna da Muvens Agência. O acesso é restrito à equipe e a clientes convidados.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className="rounded-md bg-[#DCEA1E] px-6 py-3 text-sm font-semibold text-black hover:bg-[#B9C512]">Acessar plataforma</Link>
              <Link href="/privacidade" className="rounded-md border border-white/30 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">Política de Privacidade</Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-5 py-14">
          <h2 className="text-2xl font-semibold tracking-tight">O que é o Muvens OS</h2>
          <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-neutral-700">O Muvens OS é o sistema que a Muvens Agência usa para operar o dia a dia: organizar clientes, leads e projetos, planejar e acompanhar conteúdo, controlar o financeiro e apoiar decisões comerciais com dados de mercado. Não é um serviço aberto ao público.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([t, d]) => (
              <article key={t} className="rounded-xl border border-neutral-200 bg-white p-5">
                <span className="block h-1 w-8 rounded-full bg-[#DCEA1E]" />
                <h3 className="mt-4 text-base font-semibold">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600">{d}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-y border-neutral-200 bg-white">
          <div className="mx-auto grid max-w-5xl gap-8 px-5 py-14 lg:grid-cols-2">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Integração com o Google Ads</h2>
              <p className="mt-3 text-[15px] leading-relaxed text-neutral-700">O Muvens OS se conecta à API do Google Ads com uma única finalidade: consultar métricas históricas de palavras-chave (planejamento de palavras-chave) na conta Google Ads da própria agência. A conexão é somente de leitura: o sistema não cria nem altera campanhas, lances ou orçamentos.</p>
            </div>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Como os dados do Google são usados</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-neutral-700">
                <li>Os dados alimentam o módulo de Inteligência de Mercado: volume de buscas, concorrência e faixa de lance por nicho e município.</li>
                <li>São métricas agregadas, não dados pessoais de usuários do Google.</li>
                <li>Não são vendidos, transferidos a terceiros, usados em publicidade nem para treinar modelos de IA.</li>
                <li>O uso segue a <a className="underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Política de Dados do Usuário dos Serviços de API do Google</a>, incluindo os requisitos de Uso Limitado.</li>
                <li>As credenciais ficam apenas no servidor e podem ser revogadas a qualquer momento.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-5 py-14">
          <h2 className="text-2xl font-semibold tracking-tight">Transparência</h2>
          <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-neutral-700">Leia como tratamos dados pessoais e dados de APIs e quais regras valem para o uso da plataforma.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/privacidade" className="rounded-md border border-neutral-900 px-5 py-2.5 text-sm font-semibold hover:bg-black hover:text-white">Política de Privacidade</Link>
            <Link href="/termos-de-servico" className="rounded-md border border-neutral-900 px-5 py-2.5 text-sm font-semibold hover:bg-black hover:text-white">Termos de Serviço</Link>
            <Link href="/login" className="rounded-md bg-[#DCEA1E] px-5 py-2.5 text-sm font-semibold text-black hover:bg-[#B9C512]">Acessar plataforma</Link>
          </div>
        </section>
      </main>
    </PublicShell>
  );
}
