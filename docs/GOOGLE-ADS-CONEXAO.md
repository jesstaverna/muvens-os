# Google Ads — conexão somente leitura

Leitura de campanhas, grupos, anúncios, palavras-chave, termos de pesquisa, métricas e conversões, exibidos em **Central de Marketing → Google Ads**. Nenhuma operação de escrita é implementada: campanhas, lances, orçamentos e anúncios nunca são alterados.

## Como funciona
- **OAuth 2.0** (escopo `https://www.googleapis.com/auth/adwords`, acesso offline). Botão *Conectar Google Ads* (somente administradores) → `/api/google-ads/connect` → Google → `/api/google-ads/callback`.
- O **refresh token** é cifrado (AES‑256‑GCM, chave `GOOGLE_ADS_TOKEN_ENC_KEY`) e gravado em `google_ads_connections`, tabela sem acesso para `anon`/`authenticated`. Access tokens ficam só em memória do servidor e são renovados sozinhos; `invalid_grant` marca a conexão com erro e pede reconexão. *Desconectar* revoga o token no Google.
- **Sem developer token**: desde 09/09/2026 o nível de acesso (Explorer/Basic/Standard) pertence ao projeto Google Cloud que emitiu o OAuth client. Explorer permite 2.880 operações/dia em contas de produção; a sincronização usa ~12 requisições por conta, e a sincronização manual tem intervalo mínimo de 5 minutos.
- API versão `v26` (variável opcional `GOOGLE_ADS_API_VERSION`). Erros de cota/instabilidade têm nova tentativa com espera; erros de permissão e autenticação são mostrados sem detalhes sensíveis.
- **Sincronização**: automática diária (Vercel Cron `30 8 * * *` UTC → `GET /api/google-ads/sync` com `CRON_SECRET`) e manual (botão, admin/tráfego). Primeira sincronização: 90 dias; depois, 30 dias (reconcilia conversões atrasadas). Gravação por *upsert* (sem duplicidade) e registro em `google_ads_sync_runs`.
- **CRM**: leads com GCLID/GBRAID/WBRAID ou `utm_source=google` + mídia paga, respeitando `consent_advertising`. Conversões do Google ≠ leads do CRM; as duas medidas aparecem separadas.

## Variáveis de ambiente (Vercel → Production; nunca no GitHub ou no chat)
| Variável | Valor |
|---|---|
| `GOOGLE_ADS_CLIENT_ID` / `GOOGLE_ADS_CLIENT_SECRET` | credenciais do cliente OAuth (tipo *Aplicativo da Web*) do projeto Google Cloud 336510881175 |
| `GOOGLE_ADS_TOKEN_ENC_KEY` | `openssl rand -base64 32` |
| `GOOGLE_ADS_LOGIN_CUSTOMER_ID` | opcional, só se a conta for acessada via MCC |
| `GOOGLE_ADS_REDIRECT_URI` | opcional; padrão `NEXT_PUBLIC_APP_URL/api/google-ads/callback` |

As variáveis `GOOGLE_ADS_CLIENT_ID/SECRET` já usadas pelo conector de inteligência de mercado são as mesmas.

## Passo a passo no Google Cloud (projeto 336510881175)
1. **APIs e serviços → Biblioteca**: confirme *Google Ads API* ativada. Em *Google Ads API → Visão geral*, confirme o nível de acesso do projeto (Explorer ou superior).
2. **Credenciais**: reutilize o cliente OAuth *Aplicativo da Web* existente; se não houver, crie um.
3. Em **URIs de redirecionamento autorizados** adicione `https://muvens-os.vercel.app/api/google-ads/callback` (e `http://localhost:3000/api/google-ads/callback` para testes locais).
4. **Tela de consentimento OAuth**: confirme o escopo `https://www.googleapis.com/auth/adwords`. Em modo *Teste*, adicione o e-mail Google que administra a conta Google Ads como **usuário de teste** (tokens em modo teste expiram em 7 dias; publique o app para uso contínuo).
5. Na Vercel, cadastre as variáveis acima e faça um novo deploy.
6. Em **Central de Marketing → Google Ads**, clique em *Conectar Google Ads*, entre com a conta que tem acesso à conta Google Ads da Muvens e autorize. A primeira sincronização roda automaticamente.
7. Se a conta tiver mais de uma marca, use *Contas e marcas* para vincular a conta à marca correta (isolamento por marca).

## Segurança
RLS: leitura apenas para `admin`, `trafego` e `comercial`; nenhuma política de escrita (somente service role no servidor). Testes: `supabase/tests/google_ads.test.sql`, `src/lib/google-ads/*.test.ts`.
