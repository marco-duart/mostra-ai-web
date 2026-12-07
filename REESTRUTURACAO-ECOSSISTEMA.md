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
