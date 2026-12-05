import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PREFIXES = ['/login', '/auth/confirmar', '/p/', '/descadastro/', '/diagnostico/', '/d/', '/qualificar/', '/privacidade', '/termos-de-servico', '/diagnostico-gratis', '/auditoria-google/', '/relatorio-google/', '/api/leads/webhook', '/api/meta/leadgen', '/api/public/', '/api/worker', '/api/health', '/api/google-ads/sync'];

/** Rotas acessíveis sem login. A raiz '/' é a página institucional (exigida na verificação OAuth do Google) e é tratada por igualdade exata. */
const SIGNED_CALLBACKS = ['/api/instagram/webhook', '/api/instagram/publish-worker', '/api/whatsapp/webhook', '/api/industrial-radar', '/api/industrial-whatsapp', '/api/industrial-qualify', '/api/linkedin/queue'];
export const isSignedCallback = (path: string) => SIGNED_CALLBACKS.includes(path);
export const isPublicPath = (path: string) => path === '/' || isSignedCallback(path) || PUBLIC_PREFIXES.some((p) => path === p || path.startsWith(p));

export async function updateSession(request: NextRequest) {
  // This exact public callback authenticates Meta's challenge and signed deliveries itself.
  if (isSignedCallback(request.nextUrl.pathname)) return NextResponse.next({ request });
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list: { name: string; value: string; options: CookieOptions }[]) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser(); // valida o JWT no servidor do Supabase
  const path = request.nextUrl.pathname;
  const isPublic = isPublicPath(path);

  if (!data.user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  if (data.user && path === '/login') {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }
  return response;
}
