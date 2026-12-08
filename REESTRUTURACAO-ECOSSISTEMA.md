# mostra-ai-web: MostraAi no ecossistema Maaxis

> **Fases:** F2b · F3 (categorias/produtos pelo Core, sem mudança de tela relevante) · F4 ("Estamos
> contratando") · **Depende de:** `mostra-ai-server` F2b · **Data:** 25/11/2026
>
> Leia antes: `../maaxis-core-server/docs/CONTRATO-INTEGRACAO.md` §2.3, §3, §9 e
> `../mostra-ai-server/REESTRUTURACAO-ECOSSISTEMA.md`.

---

## 1. Áreas do web

| Área | Rotas | Login |
|---|---|---|
| Vitrine pública | `/:slug`, `/:slug/mesa/:token`, agendar serviço | opcional (favoritar e agendar pedem login) |
| Painel do produtor | `/producer/*` | obrigatório + empresa (`X-Org-Id`) |
| Institucional | sobre, contato, termos, privacidade, cancelamento | não |

## 2. Remover

`src/pages/ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`, `VerifyEmailPage.tsx`,
`src/pages/app/producer/ProducerLoginPage.tsx`, `src/contexts/producerAuth.tsx`, `src/lib/clientAuth.ts`,
`src/services/producer-auth.service.ts`, `src/services/client-auth.service.ts`,
`src/hooks/useProducerAuthMutations.ts`, telas e textos de assinatura Premium/Google Play.

`AccountDeletionPage.tsx` e `AccountDeletionCancelPage.tsx`: a Google Play exige uma página web de exclusão
de conta para cada app. Substituir as duas por **uma** página `/excluir-conta` que explica que a conta é a
conta Maaxis e leva ao portal (`{MAAXIS_PORTAL_URL}/privacidade`), com o passo a passo e o e-mail de contato.
Atualizar o link de exclusão nas fichas da Play (tarefa do dono).

## 3. Login único

- Um só módulo `src/auth/maaxis.ts` (contrato §2.3, `client_id = mostra-ai-web`) para as duas áreas.
- `src/contexts/AuthContext.tsx` novo: `user`, `organizations` (do `GET /api/v1/me`), `currentOrg`,
  `pendingActivation`, `portalUrl`, `login(returnTo)`, `logout`.
- Vitrine: botão "Entrar" discreto no topo; favoritar/agendar sem login → `login(location.pathname)` e, na
  volta, conclui a ação pendente (guardada no `sessionStorage`).
- Painel do produtor: `RequireProducer` → sem login `login()`; sem empresa/ativação → tela de primeiro acesso
  (§4); com várias empresas → seletor no topo.
- Cliente axios: `Authorization` + `X-Org-Id` nas rotas `/producer/*`; tratamento de `401`, `423`, `409`,
  `PLAN_LIMIT` como no contrato.

### 3.1 Agendamento na web (`ScheduleServicePage`)
O **cadastro inline** (que chamava `/auth/register` com CPF e senha) sai. Ao confirmar o agendamento sem
login: guardar a seleção (serviços, local, data, horário) no `sessionStorage`, chamar `login()` e, na volta,
restaurar a seleção e enviar. Se a conta não tiver WhatsApp, pedir o número antes de enviar (mesma regra do app
Cliente). As duas mensagens fixas exigidas pelo dono (aprovação do produtor e "não há cancelamento por aqui")
continuam.

## 4. Primeiro acesso do produtor

- Sem empresa: "Cadastre o seu negócio" (nome, WhatsApp, cidade; documento opcional) →
  `POST /api/v1/producer/organizations`.
- Com empresa sem o MostraAi: "Ativar o MostraAi para *{empresa}*" → `…/activate`.
- Depois: assistente "O que você vende?" (tipo de oferta e consumo, o mesmo dos apps), que marca a loja como
  configurada. Antes disso, o painel mostra só o assistente.

## 5. Painel do produtor (alterações)

- **Loja (`ProducerStorePage`):** nome, WhatsApp, logo e cores com o aviso "Esses dados são da sua conta
  Maaxis e aparecem também no Dita e no Profyla"; slug, Instagram, fundo e tipo de oferta seguem como hoje.
- **Equipe (`ProducerTeamPage`):** troca o "adicionar por CPF" por "Convidar" (e-mail ou WhatsApp, rótulo
  "Garçom/Cozinha/Balcão", taxa de serviço); convite por WhatsApp abre `wa.me` com o `inviteUrl`; lista mostra
  convites pendentes.
- **Plano:** card no Dashboard com o plano ("Gratuito" ou "Suporte Axis até …") e o que está liberado.
  `PlanLimitNotice` (contrato §9) em mesas, comanda, limites de categorias, produtos e locais.
- Faixa "Suporte M.A. Axis em atendimento" quando `support: true`.
- Menu do usuário: "Minha conta Maaxis" (portal) e "Sair".

## 6. Vitrine (F4)

Na página da loja (`StorePage`), quando a API devolver `jobs`, um bloco "Estamos contratando" com as vagas
(título, local, modalidade) e o link "Ver vaga" (`publicUrl` do Profyla).

## 7. Textos legais

`TermsPage` e `PrivacyPage` continuam (a Play exige URL por app), mas passam a dizer que a conta é a **conta
Maaxis** e apontam para os Termos e a Política da conta (`ma-hub`), mantendo só o que é específico do
MostraAi (dados da vitrine, mesas, agendamentos). Texto final [DONO].

## 8. Configuração

`.env`: `VITE_MAAXIS_ISSUER`, `VITE_MAAXIS_CLIENT_ID=mostra-ai-web`, `VITE_MAAXIS_PORTAL_URL`. Dependência:
`oidc-client-ts`.

## 9. Testes

Callback e retomada da ação pendente na vitrine; seletor de empresa; primeiro acesso nos três casos; equipe por
convite; `PlanLimitNotice`; vitrine pública continua funcionando sem login (teste de regressão das rotas
`/:slug` e `/:slug/mesa/:token`).

## 10. Documentação do repo

Atualizar o `AGENTS.md` (sessões, rotas de login, cadastro inline, ecossistema com o Core).

## 11. Pronto quando

Nenhuma tela de senha; vitrine e mesa funcionando sem login; painel do produtor completo com a conta Maaxis;
página `/excluir-conta` publicada.

---

## 12. Status da F3 (08/12/2026): feito

Categorias e produtos são o catálogo compartilhado da conta (o mesmo do Dita); o web só consome o formato do
`mostra-ai-server` (campos novos aditivos, ver `../mostra-ai-server/API_DOCUMENTATION.md` §4, §6 e §8).

**Código.**
- `src/lib/catalog-api.ts` (puro): leitura da API (`mapProduct`, `mapCategory`, tolerante a servidor sem os campos novos),
  corpos de `POST`/`PATCH` (`createProductBody`, `updateProductBody`) e `ifMatchHeaders(version)`.
- `src/lib/catalog.ts` (puro): rascunho e validação do formulário, `buildCreateDto`/`buildUpdateDto` (a edição manda
  **só o que mudou**), `priceLabel` ("Sob orçamento", "a partir de", unidade), etiquetas da lista (`productBadges`),
  `canTrackStock` (chave `catalog.stock`), textos de arquivar e `classifyCatalogError` (412, 409, 503, 403, 422).
- `ProducerProductsPage`: tipo de preço (fixo, "a partir de", sob orçamento: esconde o preço), unidade, descrição curta e
  detalhes, "esgotado até", categoria ("Sem categoria"), controle de estoque (estoque inicial só ao criar; na edição o
  saldo é só leitura, em vermelho e com aviso se negativo). Sem `catalog.stock` no plano o controle fica travado com o
  `PlanLimitNotice` ("Disponível com o Suporte Axis"). "Excluir/Remover" virou **Arquivar** (confirmação e mensagens).
- `ProducerCategoriesPage`: criar (nome até 60), reordenar, arquivar; categoria pausada aparece com a etiqueta "Pausada".
- `MenuList` (vitrine e mesa): `priceLabel` com `price_mode` e `unit`.
- `If-Match`: a edição envia a `version` carregada (também em `PATCH .../scheduling`, atualizando a versão da tela depois).
  `412 VERSION_CONFLICT`: "Este item foi alterado em outro lugar. Recarregamos os dados." e a lista/formulário recarregam.
  `409 CATALOG_NOT_MIGRATED` e `503 MAAXIS_UNAVAILABLE` têm texto próprio (ver `classifyCatalogError`).
- Criar produto agora é **uma** chamada (a categoria vai no `POST`; antes eram `POST` + `PATCH`).

**Testes.** O repo usa `node --test` (sem Vitest/RTL/jsdom), então a lógica foi extraída para módulos puros e testada ali:
`src/lib/catalog.test.ts` e `src/lib/catalog-api.test.ts`. Telas (React) não têm teste de renderização.

**Limites conhecidos.**
- Sem rota de renomear/pausar categoria no servidor (só `POST`, `reorder` e `DELETE`): a tela não oferece renomear nem
  pausar (só mostra a etiqueta quando a pausa vem do Dita).
- O servidor não aceita `unit` vazio no `PATCH`: apagar a unidade na tela não a remove.
- Não há dado sobre o Dita estar ativo na conta (`GET /me` não traz os apps): o formulário diz "se a sua conta usa o
  Dita, este produto também aparece lá" em vez de afirmar.


## 13. F4: "Estamos contratando" (08/12/2026): feito

A rota pública `GET /api/v1/public/store/:slug` do `mostra-ai-server` passou a devolver `jobs` (aditivo): até 20 vagas abertas e
não vencidas do Profyla da empresa, `{ id (texto), title, location, modality, regime, public_url, closes_at }`, por `closes_at`
crescente (sem prazo por último) e depois título; `[]` quando não há (`../mostra-ai-server/REESTRUTURACAO-ECOSSISTEMA.md` §9.4,
`API_DOCUMENTATION.md`, `PUBLIC_WEB_ROUTES_DETAILED.md`). O que mudou aqui:

- **Lógica pura** em `src/lib/jobs.ts`: `normalizeJobs` (campo ausente, nulo ou de outro tipo = `[]`; ignora item sem `title` ou
  sem `public_url` http/https; `closes_at` inválido vira `null`; repetidos por `id` somem; trava de 20), `formatClosesAt`
  ("dd/mm/aaaa" no dia de **Brasília**, `America/Sao_Paulo`, e não no do navegador; plano B com UTC-3 fixo se faltar `Intl` com
  fuso), `closesAtLabel` ("Inscrições até dd/mm/aaaa"), `jobDetails` e `jobsToShow` (5 + resto).
- **Tipos e serviço**: `StoreJob` e `StoreCatalog.jobs` (sempre presente, `[]` sem vagas) em `src/types/domain.ts`;
  `getStoreBySlug` aplica `normalizeJobs`. Servidor antigo sem o campo continua funcionando.
- **Tela**: `src/components/store/StoreJobs.tsx`, montada em `StoreCatalogView` (a página `/:slug`) entre "Onde encontrar" e "Fale
  com a loja": depois do cardápio e dos locais, que são o que o cliente veio buscar, e antes do formulário de contato. Seção
  `aria-labelledby` com o título "Estamos contratando"; lista semântica (`ul`/`li`); cada vaga mostra título, local · modalidade ·
  regime e "Inscrições até dd/mm/aaaa" (só com prazo); o link "Ver vaga" abre `public_url` em nova aba com
  `rel="noopener noreferrer"` e `aria-label` "Ver vaga: <título> (abre em nova aba)". Mostra 5; com mais, o botão "Ver todas as
  vagas (N)" (`aria-expanded`, `aria-controls`) expande e vira "Mostrar menos vagas". Sem vagas, nenhum bloco.
- **Página de mesa não mostra**: `StoreCatalogView` ganhou `showJobs` (padrão `true`); `TablePage` passa `false` (quem está na mesa
  está sendo atendido, e o QR de mesa não é lugar de vaga).
- **Fuso**: `closes_at` é um instante UTC (no Profyla, "fim do dia em Brasília", ex.: `2026-12-10T02:59:59.999Z` = 09/12).

Testes: `src/lib/jobs.test.ts` (19 casos: tolerância, filtros, http/https, `closes_at`, ordem, data em Brasília, limite de 5; também
conferido com `TZ` de Kiritimati e Los Angeles). Medido: `npm test` 133 -> 152; `npx tsc --noEmit` 0 erros; `npm run lint` 103 -> 102
problemas (os arquivos novos estão limpos; o restante é anterior); `npm run build` ok. O HTML do `StoreJobs` foi conferido por
renderização no servidor (SSR) com 7 vagas e com lista vazia. Não testado: no navegador de verdade (visual, foco, clique) e contra
o servidor real.
