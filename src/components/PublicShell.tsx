import Link from 'next/link';
import { LEGAL_CONTACT_EMAIL } from '@/lib/legal';

const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';

/** Rodapé padronizado das páginas públicas e da tela de login (links jurídicos). */
export function LegalFooter({ dark = false }: { dark?: boolean }) {
  const cls = dark ? 'border-white/10 text-white/60' : 'border-neutral-300 text-neutral-500';
  const link = dark ? 'hover:text-white' : 'hover:text-black';
  return (
    <footer className={`border-t px-5 py-6 text-xs ${cls}`} style={{ fontFamily: FONT }}>
      <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span>© {new Date().getFullYear()} Muvens Agência. Todos os direitos reservados.</span>
        <nav aria-label="Links legais" className="flex flex-wrap gap-x-5 gap-y-1">
          <Link href="/" className={`underline-offset-2 hover:underline ${link}`}>Muvens OS</Link>
          <Link href="/privacidade" className={`underline-offset-2 hover:underline ${link}`}>Política de Privacidade</Link>
          <Link href="/termos-de-servico" className={`underline-offset-2 hover:underline ${link}`}>Termos de Serviço</Link>
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className={`underline-offset-2 hover:underline ${link}`}>{LEGAL_CONTACT_EMAIL}</a>
        </nav>
      </div>
    </footer>
  );
}

/** Estrutura das páginas públicas: cabeçalho preto com logotipo, conteúdo e rodapé. */
export function PublicShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F7F7F4] text-neutral-900" style={{ fontFamily: FONT }}>
      <header className="bg-black text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-4">
          <Link href="/" className="flex items-center gap-3" aria-label="Muvens OS — página inicial">
            <img src="/logo-muvens.svg" alt="Muvens" className="h-9 w-auto" />
            <span className="text-lg font-semibold tracking-[0.2em]">MUVENS OS</span>
          </Link>
          <Link href="/login" className="rounded-md bg-[#DCEA1E] px-4 py-2 text-sm font-semibold text-black hover:bg-[#B9C512]">Acessar plataforma</Link>
        </div>
      </header>
      <div className="flex-1">{wide ? children : <main className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed text-neutral-800">{children}</main>}</div>
      <LegalFooter />
    </div>
  );
}

export const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-10 text-xl font-semibold tracking-tight">{children}</h2>;
export const P = ({ children }: { children: React.ReactNode }) => <p className="mt-3">{children}</p>;
export const L = ({ items }: { items: string[] }) => <ul className="mt-3 list-disc space-y-1.5 pl-5">{items.map((i) => <li key={i}>{i}</li>)}</ul>;
