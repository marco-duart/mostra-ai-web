# MostraAi Web

## Quem é você (outra instância Claude) e o que é este repo

Este é o frontend web do MostraAi: catálogo público das lojas, a página de mesa (onde o cliente
chama o garçom escaneando um QR), e o dashboard do Producer (dono do comércio). Não tem app
mobile equivalente pro catálogo público - é a única forma de um cliente final ver o cardápio sem
instalar nada.

### Ecossistema MostraAi (5 repos) e Maaxis Core

- `mostra-ai-server` - backend NestJS+Prisma, único dono dos dados do MostraAi. Este repo só consome a
  API dele via axios. Contrato: `../mostra-ai-server/API_DOCUMENTATION.md` (fonte da verdade).
- **Maaxis Core** (`../maaxis-core-server`, portal em `../maaxis-core-web`) - dono da conta (login único,
  empresas, equipe, plano). Este site fala com ele só pelo login (OIDC) e pelo que o `mostra-ai-server`
  repassa. Contrato: `../maaxis-core-server/docs/CONTRATO-INTEGRACAO.md`. Plano da fase:
  `REESTRUTURACAO-ECOSSISTEMA.md`.
- `mostra-ai-mobile` - app do Producer/dono do comércio.
- `mostra-ai-mobile-client` - app do cliente final (cadastro de conta).
- `mostra-ai-mobile-partner` - app do parceiro/funcionário. É quem gera o link/QR de mesa que cai
  aqui na rota `/:slug/mesa/:token`.
- **`mostra-ai-web` (este repo)**.

## Stack

- React + Vite + TypeScript
- `react-router-dom` (rotas em `src/App.tsx`)
- Estilização com **Stitches** (`@stitches/react`, `src/theme/stitches.config.ts`) - tema
  dark-first. Cores por loja (`theme_primary_color`/`theme_secondary_color`) são injetadas via
  CSS custom properties (`--store-primary`, `--store-secondary`, etc.) num `<div style={...}>`
  que envolve a página - ver `getStoreThemeVars` em `src/utils/format.ts`.
- Axios (`src/lib/api.ts`), `baseURL` vem de `VITE_API_BASE_URL`. Um interceptor põe
  `Authorization: Bearer` e `X-Org-Id` só nas rotas que precisam (ver `src/auth/request-policy.ts`) e
  renova o login uma vez no `401`.
- `oidc-client-ts` (login único Maaxis, `src/auth/maaxis.ts`).

## Estrutura

```
src/
  App.tsx                     todas as rotas (react-router-dom)
  auth/                       login único Maaxis. maaxis.ts (UserManager, PKCE) é o único arquivo que toca
                              o oidc-client-ts; o resto é lógica pura testada com `node --test`:
                              bootstrap (resolveSession), store/instance (estado da sessão e empresa em uso),
                              orgs (escolha da empresa), producer-flow (o que o painel mostra em cada caso),
                              request-policy (que pedidos levam login/X-Org-Id), recover (401), callback,
                              return-to, signed-out-flag, pending-action (ação da vitrine que espera o login)
  contexts/AuthContext.tsx    AuthProvider/useAuth: status, user, organizations, currentOrg, pendingActivation,
                              portalUrl, login/signup/logout, selectOrg, flow; useProducerReady() liga as queries
  config/env.ts               VITE_MAAXIS_* (lidas só quando precisam: a vitrine não quebra sem elas)
  pages/
    auth/CallbackPage.tsx, auth/EntryPage.tsx   /auth/callback e /entrar ("Entrar" / "Criar conta grátis")
    app/customer/StorePage.tsx   catálogo público (/:slug) - wrapper fino de StoreCatalogView
    app/customer/TablePage.tsx   página de mesa (/:slug/mesa/:token)
    app/customer/ScheduleServicePage.tsx  agendamento (/:slug/agendar), ver "Agendamento de serviço"
    app/producer/*                painel do dono (resumo, loja, produtos, categorias, locais, equipe, mesas, agenda)
    AccountDeletionPage.tsx      /excluir-conta (Google Play): o cliente exclui a conta do MostraAi ali mesmo (DELETE /me); negócio vai ao portal
    NotFoundPage.tsx, PrivacyPage.tsx, TermsPage.tsx, AboutPage.tsx, ContactPage.tsx, CancellationPage.tsx
  components/
    store/StoreCatalogView.tsx    corpo do catálogo - COMPARTILHADO entre StorePage e TablePage. Loja fora do ar
                                   (404 "Loja indisponível no momento") mostra StoreUnavailable. Tem o botão
                                   "Agendar serviço" e o AccountPill ("Entrar" discreto; some na mesa).
    store/CallWaiterButton.tsx, TableComanda.tsx, StoreHeader.tsx, MenuList.tsx, LocationsList.tsx, ContactForm.tsx,
                                   StoreJobs.tsx ("Estamos contratando")
    producer/RequireProducer.tsx  porta do painel: decide a tela (entrar, cadastrar o negócio, ativar,
                                   escolher empresa, assistente "O que você vende?", suspensa, painel)
    producer/gate/*               as telas do primeiro acesso e dos problemas de conta/empresa
    producer/ProducerShell.tsx    topo com seletor de empresa, "Minha conta Maaxis", "Sair" e a faixa de suporte
    producer/PlanCard.tsx, PlanLimitNotice.tsx   plano/limites (de /me) e aviso amigável de PLAN_LIMIT
    auth/AuthCard.tsx             cartão claro das telas de entrada/primeiro acesso
    ui/Button.tsx, Card.tsx, Input.tsx, LogoSpinner.tsx
  services/       store, table, appointment, producer, comanda, novidades, me, organization, contact
  hooks/          useStoreCatalog, useTableInfo, useProducer*, useAvailability, usePlanLimit, ...
  lib/            pix.ts (Pix da comanda, F5: leitura tolerante, rótulos, regras de visibilidade, erros, validade; puro e testado), jobs.ts ("Estamos contratando": vagas do Profyla, puro e testado), api.ts (axios + interceptors), errors.ts (códigos/mensagens/PLAN_LIMIT), plan.ts, team.ts,
                  schedule.ts, queryClient.ts, single-flight.ts, catalog.ts + catalog-api.ts (catálogo compartilhado:
                  formulário, etiquetas, preço por tipo, If-Match, erros; puros e testados)
  types/          domain.ts, producer.ts, client.ts, maaxis.ts (formato do GET /me)
```

## Rotas (`src/App.tsx`)

- `/` → 404
- `/auth/callback` → `CallbackPage` (volta do login); `/entrar` → `EntryPage`; `/producer/login` redireciona
  para `/entrar`
- `/producer` (+ filhas `store`, `products`, `categories`, `locations`, `team`, `tables`, `agenda`,
  `novidades`) → painel, protegido por `RequireProducer`
- `/privacy`, `/terms`, `/about`, `/contact`, `/cancel`, `/excluir-conta` (`/account-deletion` redireciona)
- `/:slug` → `StorePage`; `/:slug/mesa/:token` → `TablePage`; `/:slug/agendar` → `ScheduleServicePage`
- `*` → 404

Slugs `entrar`, `producer`, `auth` etc. ficam sombreados pelas rotas fixas.

## Login único Maaxis (sessões)

- **Não existe mais** login, cadastro, senha, recuperação de senha, verificação de e-mail, contratos,
  assinatura Premium nem Google Play neste site. Tudo é da conta Maaxis (Core).
- Cliente OIDC `mostra-ai-web` (público, PKCE), redirect `<site>/auth/callback`, tokens no `localStorage`
  (gerenciados pelo `oidc-client-ts`, renovação automática). Variáveis `VITE_MAAXIS_ISSUER`,
  `VITE_MAAXIS_CLIENT_ID`, `VITE_MAAXIS_PORTAL_URL` (ver `.env.example`; em dev o site roda em
  `http://localhost:5174`, `vite.config.ts` com `strictPort`).
- Dois caminhos de entrada: `login()` ("Entrar") e `signup()` ("Criar conta grátis", `screen_hint=signup`).
- `AuthProvider` carrega a sessão (`GET /api/v1/me`) uma vez. `authStore` guarda o `me` e a empresa em uso
  (`mostraai:currentOrgId` no `localStorage`); o interceptor do axios manda `X-Org-Id` em `/producer/*`
  (menos `/producer/organizations*`) e em `/novidades`.
- **Vitrine e mesa são públicas**: as rotas `/public/*` nunca levam token nem `X-Org-Id`, e um erro nelas não manda
  ninguém ao login. Não mexa em `request-policy.ts` sem ler os testes.
- Painel: `RequireProducer` + `decideProducerFlow`. Sem empresa → "Cadastre o seu negócio"
  (`POST /producer/organizations`); empresa sem o MostraAi → "Ativar" (`POST .../activate`); várias empresas →
  seletor; assistente "O que você vende?" (`PATCH /producer/store`) enquanto `setupCompleted` for falso; empresa
  suspensa (`423 ORG_SUSPENDED`) e app desativado (`409 APP_NOT_ACTIVE`) têm tela própria. Só `appRole = admin`
  usa o painel (quem só é parceiro vê um aviso e o app Parceiro).
- Erros: `lib/errors.ts` (`PLAN_LIMIT` com `feature/limit/current`, `MAAXIS_UNAVAILABLE`, ...). Telas de criação
  usam `usePlanLimit` + `PlanLimitNotice` (botão "Falar com a M.A. Axis" / "Pedir ajuda ao Suporte Axis").
- Linguagem para o comerciante: "conta", "negócio"/"empresa". Nada de "token", "OIDC" ou "organização" na tela.
- Equipe: convite por e-mail/WhatsApp (`/producer/team`); convite por WhatsApp abre `wa.me` com o `inviteUrl`
  (só existe na resposta da criação, a lista de pendentes não o traz).
- Plano: card no Resumo vem de `/me` (`entitlement`): "Gratuito" ou "Suporte Axis até dd/mm/aaaa".

## Agendamento de serviço (`/:slug/agendar`)

Fluxo completo em `ScheduleServicePage.tsx` (um arquivo só, página grande e autocontida): escolher serviço(s) →
(se agendável) localização/data/horário (`GET /public/store/:slug/availability`) → confirmar →
`POST /client/appointments`. Sempre nasce com status PENDING.

- **Sem login** ao confirmar: a seleção vai para o `sessionStorage` (`auth/pending-action.ts`), a pessoa vai para
  o login ("Entrar para enviar" ou "Criar conta grátis") e volta para `/:slug/agendar`; a seleção é
  restaurada e o pedido é enviado sozinho (se a conta tem WhatsApp). O antigo cadastro inline com CPF e senha
  (`/auth/register`) acabou.
- **Conta sem WhatsApp**: a tela pede o número antes de enviar. O servidor não tem rota para gravar o telefone da
  conta; por isso o número vai nas observações do agendamento ("WhatsApp para contato: ..."), ver `lib/schedule.ts`.
- **Duas mensagens fixas na tela**, exigidas pelo dono do produto - não remova sem confirmar de novo: (1) o
  agendamento depende de aprovação do produtor, vale agendar com antecedência; (2) não há cancelamento por aqui,
  falar direto com o produtor (a tela de sucesso mostra WhatsApp/Instagram da loja).
- **`StoreIdentity` no catálogo público tem `id`** (necessário: `POST /client/appointments` exige `store_id`).
- Serviços agendáveis (`is_schedulable=true`) e sob consulta não podem ser combinados no mesmo pedido.
- Datas: lista dos próximos 21 dias (calendário local). Horário UTC-como-parede (`${data}T${hora}:00.000Z`),
  ver `lib/schedule.ts` e `mostra-ai-server/src/public/store.service.ts`.
- Plano sem Agenda: `403 PLAN_LIMIT` vira "este negócio ainda não recebe agendamentos pelo site".

## Catálogo compartilhado (F3)

Categorias e produtos são do catálogo da conta Maaxis (o mesmo do Dita); o `mostra-ai-server` guarda a projeção e as
rotas `/producer/categories` e `/producer/products` seguem as mesmas, com campos novos.

- Produto: `price_mode` (`FIXED|FROM|QUOTE`; QUOTE vem com `price: 0` e a vitrine mostra "Sob orçamento"), `unit`,
  `details`, `status`, `sold_out_until`, `track_stock`, `stock_quantity` (texto, só produtor, pode ser negativo),
  `version`. `is_available` é calculado. Estoque (`track_stock`) exige `catalog.stock` no plano.
- "Excluir" é **arquivar** (textos "Arquivar"); some da lista.
- Editar manda `If-Match: "<version>"`; `412 VERSION_CONFLICT` recarrega. A edição manda só os campos alterados
  (`buildUpdateDto`). `stock_quantity` nunca vai no `PATCH`.
- Lógica em `lib/catalog.ts`/`lib/catalog-api.ts` (testável com `node --test`); a página só liga a tela.
- Categorias: o servidor não tem renomear/pausar ainda (só criar, reordenar, arquivar).

## "Estamos contratando" (F4)

`StoreCatalogView` mostra, entre "Onde encontrar" e o contato, as vagas abertas do Profyla (`jobs` de
`GET /public/store/:slug`, aditivo, `[]` sem vagas; só na página `/:slug`, a de mesa passa `showJobs={false}`). Lógica pura e
testada em `lib/jobs.ts` (`normalizeJobs`, `formatClosesAt`, `jobsToShow`); `getStoreBySlug` já entrega `jobs` normalizado, então
`StoreCatalog.jobs` nunca é `undefined`. Tela: `components/store/StoreJobs.tsx` (5 vagas + "Ver todas as vagas"; "Ver vaga" abre
`public_url` em nova aba com `rel="noopener noreferrer"`). `closes_at` é um instante UTC que no Profyla significa "fim do dia
em Brasília": mostre sempre a data de Brasília, nunca a do navegador.

## Pix da comanda (F5)

O dono cobra a comanda **fechada** no Pix, na conta Mercado Pago da própria empresa (o dinheiro não passa pela Maaxis). O
servidor faz tudo; o site só mostra. Contrato: `../mostra-ai-server/API_DOCUMENTATION.md` (§12) e `REESTRUTURACAO-ECOSSISTEMA.md` §10.

- **Lógica pura e testada** em `lib/pix.ts` (+ `pix.test.ts`, tipos em `types/payments.ts`): `normalizePayments`/`normalizeComandaPayment`/
  `normalizePixCharge` (servidor antigo sem os campos = `null`/sem pagamento), `qrDataUri` (só PNG em base64 válido vira `data:image/png;base64,...`;
  senão a tela mostra só o código), `pixOffer` (quando aparece o botão, o aviso do plano ou o "Conecte o Mercado Pago"), `describePix`
  (o que a folha mostra em cada estado), `pixPollDelay` (5 s por até 2 min), `classifyPixError` (código -> frase), `formatBrazilDateTime`
  (validade sempre em Brasília), `formatCents`.
- **Tela:** `components/producer/PixChargeDialog.tsx` (folha aberta por "Cobrar no Pix"/"Ver Pix" no detalhe da comanda em
  `ProducerComandasPanel`). O código e o QR ficam só no estado da folha: nada em log, `localStorage`, URL nem cache do React Query.
  `GET .../pix` não devolve o código; para reabrir, `POST` de novo (devolve o mesmo Pix, `reused: true`).
- **Quando aparece "Cobrar no Pix":** comanda `CLOSED`, sem `paid_at`/`paid_via`, e `payments.enabled` (de `GET /producer/store`, com `/me` de
  reserva). Sem o direito no plano (`mostra-ai.payments` falso): `PlanLimitNotice` "Disponível com o Suporte Axis". Conta sem recebimento
  conectado: "Conecte o Mercado Pago no portal da conta" **só para o dono** (`role = OWNER`). "Paga" é `paid_at`/`paid_via` (o `status`
  continua OPEN/CLOSED).
- **Erros** nunca derrubam a comanda: `classifyPixError` (`PAYER_REQUIRED` pede o e-mail do pagador e repete; `PIX_ALREADY_PAID` recarrega;
  `503` = "Não foi possível agora, tente de novo em instantes."). Estorno (`REFUNDED`): aviso "Pix devolvido: confira a venda."; a venda
  não é desfeita sozinha.
- Lista de comandas: selo "Paga no Pix" / "Pix aguardando" / "Pix devolvido".

## Funcionalidade de mesa (mais recente)

`TablePage` valida o token via `GET /api/v1/public/tables/:token` (`useTableInfo` hook, mesmo
padrão de `useStoreCatalog`). Se 404 (token inválido OU mesa já fechada - o servidor apaga o
token ao fechar, então dá pra tratar os dois casos igual), mostra "Mesa indisponível" em vez do
catálogo. Se válido, renderiza `StoreCatalogView` (com o `store_slug` retornado pelo backend, não
o `:slug` da URL - eles deveriam bater, mas quem manda é o token) passando um `footer` com
`CallWaiterButton`, que faz `POST /api/v1/public/tables/:token/attendance` (`type`:
`CALL_WAITER` ou `REQUEST_BILL`). O estado dos botões vem do servidor: `useTableInfo` atualiza a
mesa a cada 10s e o `attendances` diz se há chamado pendente de cada tipo (pendente = botão
desabilitado; atendido = volta a funcionar). Com comanda aberta, `TableComanda` mostra os itens e
os totais (`comanda` no mesmo GET) e aparece o botão "Pedir a conta".

## Como rodar

`npm install`, copie `.env.example` para `.env` e ajuste; depois `npm run dev` (porta 5174). Precisa do
`mostra-ai-server` e do Maaxis Core rodando para entrar. Testes: `npm test` (`node --test "src/**/*.test.ts"`,
só lógica pura, sem navegador). Checagens: `npx tsc --noEmit`, `npm run lint`, `npm run build`.
