import Link from 'next/link';
import {
  ArrowLeft, ArrowRight, BarChart3, Check, CheckCircle2, CircleHelp,
  Clock3, ExternalLink, Facebook, Instagram, Linkedin, Link2,
  LockKeyhole, RefreshCw, Settings2, Sparkles, Unplug, Users,
} from 'lucide-react';
import { requireModule } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { Field } from '@/components/ui';
import { SubmitButton } from '@/components/SubmitButton';
import { dateTimeBR } from '@/lib/format';
import { decryptSocialSecret, getMetaPages, providerIsConfigured } from '@/lib/social-auth';
import {
  disconnectSocialConnection, finishLinkedInConnection,
  finishMetaConnection, syncSocialConnectionNow,
} from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Conectar redes sociais | MUVENS OS' };

type Pending = {
  id: string; provider: 'meta' | 'linkedin'; token_ciphertext: string;
  created_by: string; expires_at: string;
};
type Connection = {
  id: string; platform: string; display_name: string;
  remote_id: string; status: string;
  last_sync_at: string | null; last_error: string | null;
};

const networks: Record<string, { name: string; Icon: typeof Instagram }> = {
  instagram: { name: 'Instagram', Icon: Instagram },
  facebook: { name: 'Facebook', Icon: Facebook },
  linkedin: { name: 'LinkedIn', Icon: Linkedin },
};

function Status({ connected, ready }: { connected: boolean; ready: boolean }) {
  if (connected) return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
      <CheckCircle2 className="h-3.5 w-3.5" /> Conectada
    </span>
  );
  return <span className="rounded-full border border-line bg-subtle px-2.5 py-1 text-[11px] font-medium text-muted">
    {ready ? 'Pronta para conectar' : 'Configuração pendente'}
  </span>;
}

export default async function Redes({
  searchParams,
}: {
  searchParams: Promise<{ pending?: string }>;
}) {
  const { profile, supabase } = await requireModule('configuracoes');
  if (profile.role !== 'admin') {
    return <div className="card">
      <h1 className="text-lg font-semibold">Conexões das redes sociais</h1>
      <p className="mt-2 text-sm text-muted">Para proteger as contas, somente a administração pode conectar ou desconectar redes.</p>
    </div>;
  }

  const q = await searchParams;
  const admin = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : null;
  const { data: client } = await supabase.from('clients').select('id').eq('name', 'MUVENS').maybeSingle();
  const [{ data: conns, error: listError }, { data: auth }] = await Promise.all([
    client
      ? supabase.from('social_connections')
          .select('id,platform,display_name,remote_id,status,last_sync_at,last_error')
          .eq('client_id', client.id).order('platform')
      : Promise.resolve({ data: [], error: null }),
    admin && q.pending && /^[a-f0-9-]{36}$/i.test(q.pending)
      ? admin.from('social_oauth_pending').select('*')
          .eq('id', q.pending).eq('created_by', profile.id)
          .gt('expires_at', new Date().toISOString()).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const pending = auth as Pending | null;
  let pages: Array<{ id: string; name: string; instagram?: string }> = [];
  let pendingError: string | null = null;

  if (pending?.provider === 'meta') {
    try {
      const parsed = JSON.parse(decryptSocialSecret(pending.token_ciphertext)) as { token: string };
      const authorizedPages = await getMetaPages(parsed.token);
      pages = authorizedPages.map(page => ({
        id: page.id,
        name: page.name,
        instagram: page.instagram_business_account?.username ||
          (page.instagram_business_account?.id ? 'Conta profissional vinculada' : undefined),
      }));
    } catch {
      pendingError = 'Não conseguimos encontrar as Páginas autorizadas. Tente conectar novamente e confira o acesso à Página da Muvens.';
    }
  }

  const saved = (conns ?? []) as Connection[];
  const active = saved.filter(c => c.status === 'connected');
  const instagram = active.find(c => c.platform === 'instagram');
  const facebook = active.find(c => c.platform === 'facebook');
  const linkedin = active.find(c => c.platform === 'linkedin');
  const metaReady = Boolean(admin && providerIsConfigured('meta'));
  const linkedInReady = Boolean(admin && providerIsConfigured('linkedin'));
  const fullyConnected = Boolean(instagram && facebook && linkedin);

  return <div className="mx-auto max-w-[1120px] space-y-7 pb-10">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link href="/configuracoes?tab=integracoes" className="inline-flex items-center gap-2 text-xs font-medium text-muted transition hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Voltar para integrações
      </Link>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-muted">
        <LockKeyhole className="h-3.5 w-3.5" /> Acesso exclusivo da administração
      </span>
    </div>

    <header className="relative overflow-hidden rounded-[26px] bg-[#0D100C] px-6 py-7 text-white sm:px-9 sm:py-9">
      <div aria-hidden className="pointer-events-none absolute -right-12 -top-28 h-60 w-60 rounded-full bg-[#DCEA1E]/15 blur-3xl" />
      <div className="relative flex flex-wrap items-center justify-between gap-5">
        <div className="max-w-[630px]">
          <div className="mb-3 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.17em] text-[#DCEA1E]">
            <Sparkles className="h-3.5 w-3.5" /> Marketing conectado
          </div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight sm:text-[36px]">
            Suas redes, em um só lugar.
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-6 text-white/65">
            Conecte os perfis da Muvens e acompanhe o que está dando resultado, sem precisar preencher relatórios toda semana.
          </p>
        </div>
        <div className="w-full rounded-2xl border border-white/15 bg-white/[.06] px-5 py-4 sm:w-auto sm:min-w-[178px]">
          <p className="text-[11px] text-white/60">Redes conectadas</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums"><span className="text-[#DCEA1E]">{active.length}</span><span className="text-lg text-white/45"> / 3</span></p>
          <div className="mt-3 flex gap-1.5">
            {['instagram', 'facebook', 'linkedin'].map(network =>
              <span key={network} className={'h-1.5 flex-1 rounded-full ' +
                (active.some(c => c.platform === network) ? 'bg-[#DCEA1E]' : 'bg-white/20')} />
            )}
          </div>
        </div>
      </div>
    </header>

    {pending?.provider === 'meta' && (
      <section className="rounded-2xl border border-[#DCEA1E]/50 bg-surface p-5 shadow-sm sm:p-6" aria-labelledby="meta-pending-title">
        <div className="mb-4 flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#DCEA1E]/20"><Check className="h-5 w-5" /></span>
          <div>
            <h2 id="meta-pending-title" className="text-lg font-semibold">Só falta escolher a Página da Muvens.</h2>
            <p className="mt-1 text-sm leading-6 text-muted">Seu acesso foi autorizado. Selecione a Página certa para conectar também o Instagram profissional vinculado a ela.</p>
          </div>
        </div>
        {pendingError && <p role="alert" className="mb-4 rounded-xl border border-danger/20 bg-danger/10 p-3 text-sm text-danger">{pendingError}</p>}
        {pages.length > 0 ? <form action={finishMetaConnection} className="max-w-xl space-y-4">
          <input type="hidden" name="pending" value={pending.id} />
          <Field label="Qual Página você quer conectar?">
            <select name="page_id" className="input" required defaultValue="">
              <option value="" disabled>Selecione a Página da Muvens</option>
              {pages.map(page => <option key={page.id} value={page.id}>
                {page.name}{page.instagram ? ' · Instagram: ' + page.instagram : ' · sem Instagram vinculado'}
              </option>)}
            </select>
          </Field>
          <SubmitButton className="btn btn-primary" pendingText="Conectando…">Concluir conexão <ArrowRight className="h-4 w-4" /></SubmitButton>
        </form> : <p className="text-sm text-muted">Nenhuma Página disponível. Confira seu acesso à Página da Muvens no Facebook e tente novamente.</p>}
      </section>
    )}

    {pending?.provider === 'linkedin' && (
      <section className="rounded-2xl border border-[#DCEA1E]/50 bg-surface p-5 shadow-sm sm:p-6" aria-labelledby="linkedin-pending-title">
        <h2 id="linkedin-pending-title" className="text-lg font-semibold">Estamos quase lá com o LinkedIn.</h2>
        <p className="mb-5 mt-2 text-sm leading-6 text-muted">Para confirmar que estamos conectando a página certa, informe o ID numérico e o nome da página empresarial da Muvens.</p>
        <form action={finishLinkedInConnection} className="grid max-w-2xl gap-4 sm:grid-cols-2">
          <input type="hidden" name="pending" value={pending.id} />
          <Field label="ID numérico da Página">
            <input className="input" name="organization_id" required pattern="[0-9]{3,20}" placeholder="Ex.: 12345678" />
          </Field>
          <Field label="Nome da Página">
            <input className="input" name="display_name" defaultValue="MUVENS" required maxLength={120} />
          </Field>
          <div className="sm:col-span-2"><SubmitButton className="btn btn-primary" pendingText="Verificando…">Concluir conexão <ArrowRight className="h-4 w-4" /></SubmitButton></div>
        </form>
        <details className="mt-4 text-xs text-muted">
          <summary className="cursor-pointer font-medium hover:text-fg">Onde encontro o ID da página?</summary>
          <p className="mt-2 leading-5">É o identificador numérico da organização no LinkedIn, diferente do endereço público da página. Ele pode ser consultado nas configurações ou informações administrativas da página.</p>
        </details>
      </section>
    )}

    <section aria-labelledby="connect-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="connect-title" className="text-lg font-semibold">{fullyConnected ? 'Tudo conectado!' : 'Vamos conectar suas contas?'}</h2>
          <p className="mt-1 text-sm text-muted">Escolha por onde começar. Cada rede pode ser conectada separadamente.</p>
        </div>
        <Link href="/inicio" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-fg">Ver painel de resultados <ArrowRight className="h-3.5 w-3.5" /></Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <article className="flex min-h-[265px] flex-col rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex -space-x-1.5">
              <span className="grid h-11 w-11 place-items-center rounded-xl border-2 border-surface bg-[#F4D7E8] text-[#A7327C]"><Instagram className="h-5 w-5" /></span>
              <span className="grid h-11 w-11 place-items-center rounded-xl border-2 border-surface bg-[#E2EBFF] text-[#2866BF]"><Facebook className="h-5 w-5" /></span>
            </div>
            <Status connected={Boolean(instagram && facebook)} ready={metaReady} />
          </div>
          <h3 className="mt-4 text-[17px] font-semibold">Instagram e Facebook</h3>
          <p className="mt-1 text-sm leading-6 text-muted">
            Descubra quais posts alcançam mais pessoas, geram interação e trazem visitas para a Muvens.
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1"><CheckCircle2 className={'h-3.5 w-3.5 ' + (instagram ? 'text-emerald-600' : 'text-muted/45')} /> Instagram {instagram ? 'conectado' : 'pendente'}</span>
            <span className="inline-flex items-center gap-1"><CheckCircle2 className={'h-3.5 w-3.5 ' + (facebook ? 'text-emerald-600' : 'text-muted/45')} /> Facebook {facebook ? 'conectado' : 'pendente'}</span>
          </div>
          <div className="mt-auto pt-5">
            {metaReady ? <a href="/api/social/oauth/meta/start" className="btn btn-primary inline-flex w-full justify-center gap-2">
              <Link2 className="h-4 w-4" /> {instagram && facebook ? 'Reconectar contas' : 'Conectar com Facebook'}
            </a> : <a href="#como-ativar" className="btn inline-flex w-full justify-center gap-2">
              Ver como ativar <ArrowRight className="h-4 w-4" />
            </a>}
            <p className="mt-2 text-center text-[11px] text-muted">
              {metaReady ? 'Você escolhe a Página da Muvens antes de finalizar.' : 'Primeiro precisamos preparar o acesso oficial da Meta.'}
            </p>
          </div>
        </article>

        <article className="flex min-h-[265px] flex-col rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#E2EDFF] text-[#0A66C2]"><Linkedin className="h-5 w-5" /></span>
            <Status connected={Boolean(linkedin)} ready={linkedInReady} />
          </div>
          <h3 className="mt-4 text-[17px] font-semibold">LinkedIn</h3>
          <p className="mt-1 text-sm leading-6 text-muted">
            Acompanhe como os conteúdos da página empresarial estão performando, com impressões e interações.
          </p>
          <div className="mt-3 text-[11px] text-muted">
            {linkedin ? 'Página vinculada: ' + linkedin.display_name : 'Para conectar, você precisa administrar a Página da Muvens.'}
          </div>
          <div className="mt-auto pt-5">
            {linkedInReady ? <a href="/api/social/oauth/linkedin/start" className="btn btn-dark inline-flex w-full justify-center gap-2">
              <Link2 className="h-4 w-4" /> {linkedin ? 'Reconectar LinkedIn' : 'Conectar LinkedIn'}
            </a> : <a href="#como-ativar" className="btn inline-flex w-full justify-center gap-2">
              Ver como ativar <ArrowRight className="h-4 w-4" />
            </a>}
            <p className="mt-2 text-center text-[11px] text-muted">
              {linkedInReady ? 'A autorização é feita no site oficial do LinkedIn.' : 'Precisamos liberar o acesso aos dados da página.'}
            </p>
          </div>
        </article>
      </div>
    </section>

    {saved.length > 0 && <section aria-labelledby="accounts-title" className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="accounts-title" className="text-base font-semibold">Suas contas</h2>
          <p className="mt-1 text-xs text-muted">Veja quando os resultados foram atualizados e sincronize quando precisar.</p>
        </div>
        <span className="text-xs text-muted">{active.length} de 3 conectadas</span>
      </div>
      {listError && <p role="alert" className="mb-4 text-sm text-danger">Não conseguimos carregar as contas. Atualize a página.</p>}
      <div className="divide-y divide-line">
        {saved.map(c => {
          const N = networks[c.platform];
          const AccountIcon = N?.Icon ?? Users;
          return <div key={c.id} className="flex flex-wrap items-center gap-3 py-4 first:pt-0 last:pb-0">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-subtle">
              <AccountIcon className="h-5 w-5" />
            </span>
            <div className="min-w-[170px] flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">{N?.name ?? c.platform}</span>
                {c.status === 'connected'
                  ? <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Conectada</span>
                  : <span className="text-xs font-medium text-amber-700 dark:text-amber-300">Precisa de atenção</span>}
              </div>
              <p className="mt-0.5 truncate text-xs text-muted">{c.display_name}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                <Clock3 className="h-3.5 w-3.5" />
                {c.last_sync_at ? 'Atualizada em ' + dateTimeBR(c.last_sync_at) : 'Aguardando primeira atualização'}
              </p>
              {c.last_error && <p className="mt-2 max-w-xl text-xs leading-5 text-muted">{c.last_error}</p>}
            </div>
            <div className="flex items-center gap-2">
              <form action={syncSocialConnectionNow.bind(null, c.id)}>
                <SubmitButton className="btn btn-sm" pendingText="Atualizando…">
                  <RefreshCw className="h-3.5 w-3.5" /> Atualizar
                </SubmitButton>
              </form>
              <details className="relative">
                <summary className="flex min-h-9 cursor-pointer list-none items-center rounded-lg border border-line px-3 text-xs font-medium text-muted hover:bg-subtle">
                  Opções
                </summary>
                <div className="absolute right-0 z-10 mt-1 w-[190px] rounded-xl border border-line bg-surface p-2 shadow-lg">
                  <form action={disconnectSocialConnection.bind(null, c.id)}>
                    <SubmitButton className="flex w-full items-center justify-start gap-2 rounded-lg px-3 py-2 text-xs text-danger hover:bg-subtle" pendingText="Desconectando…">
                      <Unplug className="h-3.5 w-3.5" /> Desconectar conta
                    </SubmitButton>
                  </form>
                </div>
              </details>
            </div>
          </div>;
        })}
      </div>
    </section>}

    <section id="como-ativar" className="rounded-2xl border border-line bg-surface p-5 sm:p-6" aria-labelledby="help-title">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-subtle"><CircleHelp className="h-5 w-5" /></span>
        <div className="flex-1">
          <h2 id="help-title" className="text-base font-semibold">Precisa de ajuda para conectar?</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">
            Antes de conectar pela primeira vez, precisamos autorizar o MUVENS OS a consultar os resultados das suas redes. Essa preparação é feita uma única vez para cada aplicativo.
          </p>
        </div>
      </div>
      <ol className="mt-5 grid gap-3 sm:grid-cols-3">
        {[
          ['1', 'Prepare o acesso', 'Crie o aplicativo oficial da Meta ou do LinkedIn e libere a leitura de resultados.'],
          ['2', 'Autorize sua conta', 'Volte aqui, clique em Conectar e escolha a Página certa da Muvens.'],
          ['3', 'Acompanhe tudo', 'Confira os resultados na tela Início e atualize os dados sempre que quiser.'],
        ].map(([number, heading, description]) => <li key={number} className="rounded-xl border border-line bg-subtle/40 p-4">
          <span className="mb-3 grid h-8 w-8 place-items-center rounded-lg bg-[#DCEA1E]/25 text-xs font-bold">{number}</span>
          <p className="text-sm font-semibold">{heading}</p>
          <p className="mt-1 text-xs leading-5 text-muted">{description}</p>
        </li>)}
      </ol>
      <details className="mt-5 rounded-xl border border-line px-4 py-3">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium">
          <Settings2 className="h-4 w-4" /> Sou administrador: ver configuração técnica
          <span className="ml-auto text-[11px] font-normal text-muted">Opcional</span>
        </summary>
        <div className="mt-4 space-y-3 border-t border-line pt-4 text-xs leading-6 text-muted">
          <p>As integrações precisam de aplicativos oficiais e credenciais privadas configuradas no servidor. Nenhuma senha ou token deve ser enviado pelo chat.</p>
          <p>
            <a href="https://developers.facebook.com/apps/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-fg underline">Meta for Developers <ExternalLink className="h-3 w-3" /></a>
            {' · '}
            <a href="https://www.linkedin.com/developers/apps" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-fg underline">LinkedIn Developers <ExternalLink className="h-3 w-3" /></a>
          </p>
          <p>É necessário configurar as URLs de retorno, as permissões e as variáveis privadas de cada aplicativo. A integração será habilitada quando o servidor estiver pronto.</p>
          <a href="https://github.com/jesstaverna/muvens-os/blob/feature/social-oauth-oficial/docs/REDES-SOCIAIS-APIS-OFICIAIS.md" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-fg underline">
            Abrir guia completo <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </details>
    </section>

    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
      <span className="inline-flex items-center gap-1.5"><LockKeyhole className="h-3.5 w-3.5" /> Suas contas continuam sob seu controle.</span>
      <Link href="/social-insights" className="inline-flex items-center gap-1.5 font-semibold hover:text-fg">
        Ver desempenho das redes <BarChart3 className="h-3.5 w-3.5" />
      </Link>
    </div>
  </div>;
}
