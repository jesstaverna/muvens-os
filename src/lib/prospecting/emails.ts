// E-mails comerciais PÚBLICOS encontrados no site da própria empresa (links mailto: e e-mails escritos na página).

const BAD_LOCAL = /^(noreply|no-reply|donotreply|do-not-reply|mailer-daemon|postmaster|abuse|webmaster|root|admin@wix|sentry|example|exemplo|test|teste|fulano|seunome|seu|seuemail|email|nome|usuario|user|name|info@example)$/i;
const BAD_DOMAIN = /(example\.|exemplo\.|sentry\.|wixpress\.|wix\.com|sentry-next|domain\.com|email\.com|seudominio|yourdomain|schema\.org|w3\.org|googleusercontent|gstatic|cloudflare|godaddy|squarespace|shopify)/i;
const IMG_SUFFIX = /\.(png|jpe?g|gif|webp|svg|css|js)$/i;
// ordem de preferência para o 1º contato comercial (mais genérico/comercial primeiro)
const PREFERRED = ['comercial', 'vendas', 'compras', 'suprimentos', 'orcamento', 'orcamentos', 'diretoria', 'contato', 'atendimento', 'marketing', 'fale', 'ola', 'oi', 'info', 'clinica', 'escritorio', 'administrativo', 'adm', 'secretaria', 'recepcao', 'financeiro'];

/** Validação conservadora de sintaxe e placeholders; não verifica existência da caixa. */
export function validContactEmail(value?:string|null):boolean {
  const e=value??'';
  if(!/^[a-z0-9._+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(e))return false;
  const [local,domain]=e.split('@');
  return local.length<=40&&!local.startsWith('.')&&!local.endsWith('.')&&!local.includes('..')&&!domain.split('.').some(d=>d.startsWith('-')||d.endsWith('-'))&&!IMG_SUFFIX.test(e)&&!BAD_LOCAL.test(local)&&!BAD_DOMAIN.test(domain)&&!/@\d+x/.test(e);
}
export function extractEmails(html: string): string[] {
  const found=new Set<string>();
  const text=html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi,' ').replace(/<!--[\s\S]*?-->/g,' ').replace(/&#64;|&commat;|\[at\]|\(at\)/gi,'@');
  const record=(s:string)=>{let email=s.trim().toLowerCase();try{email=decodeURIComponent(email).trim();}catch{return;}if(validContactEmail(email))found.add(email);};
  for(const m of text.matchAll(/mailto:([a-z0-9._%+@-]+(?:\.[a-z0-9._%+@-]+)*)/gi))record(m[1]);
  const visible=text.replace(/<[^>]+>/g,' ');
  for(const m of visible.matchAll(/[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi))record(m[0]);
  return [...found].slice(0,12);
}

/** Escolhe o melhor e-mail de contato: do mesmo domínio do site e com nome "comercial" (contato@, comercial@…). */
export function pickBestEmail(emails: string[], websiteDomain?: string | null): string | null {
  emails=emails.filter(validContactEmail);
  if (!emails.length) return null;
  const dom = (websiteDomain ?? '').replace(/^www\./, '').toLowerCase();
  const score = (e: string) => { const [l, d] = e.split('@'); const i = PREFERRED.findIndex((p) => l === p || l.startsWith(p)); return (dom && (d === dom || d.endsWith('.' + dom) || dom.endsWith('.' + d)) ? 100 : 0) + (i >= 0 ? PREFERRED.length - i : 0); };
  return [...emails].sort((a, b) => score(b) - score(a))[0];
}

export type EmailKind = 'comercial' | 'compras' | 'diretoria' | 'marketing' | 'financeiro' | 'rh' | 'geral' | 'pessoal';
export const EMAIL_KIND_LABEL: Record<EmailKind, string> = { comercial: 'Comercial / vendas', compras: 'Compras / suprimentos', diretoria: 'Diretoria', marketing: 'Marketing', financeiro: 'Financeiro', rh: 'RH', geral: 'Contato geral', pessoal: 'Pessoa (nome)' };
/** Classifica pelo texto antes do @ (ex.: compras@, vendas@, diretoria@). Não adivinha nada: só rotula o que foi publicado. */
export function classifyEmail(email: string): EmailKind {
  const l = email.split('@')[0].toLowerCase();
  if (/^(comercial|vendas|venda|orcamento|orcamentos|representante|negocios)/.test(l)) return 'comercial';
  if (/^(compras|suprimentos|cotacao|cotacoes|fornecedor|fornecedores|procurement|licitacao)/.test(l)) return 'compras';
  if (/^(diretoria|diretor|diretora|presidencia|ceo|socio|gerencia|gerente)/.test(l)) return 'diretoria';
  if (/^(marketing|mkt|comunicacao|imprensa|midia)/.test(l)) return 'marketing';
  if (/^(financeiro|cobranca|contabil|fiscal|nf|nfe)/.test(l)) return 'financeiro';
  if (/^(rh|recrutamento|vagas|trabalheconosco|curriculo|carreiras|gente)/.test(l)) return 'rh';
  if (/^(contato|atendimento|fale|ola|oi|info|sac|geral|administrativo|adm|secretaria|recepcao|escritorio|clinica|loja|central)/.test(l)) return 'geral';
  return 'pessoal';
}
