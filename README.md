# mostra-ai-web

Web do MostraAi: vitrine pública das lojas (`/:slug`), página de mesa (`/:slug/mesa/:token`), agendamento de
serviço e o painel do lojista (`/producer`). O login é a conta Maaxis (login único); não há senha neste site.

## Rodar

```bash
npm install
cp .env.example .env   # ajuste VITE_API_BASE_URL e as variáveis VITE_MAAXIS_*
npm run dev            # http://localhost:5174
```

Para entrar é preciso o `mostra-ai-server` e o Maaxis Core no ar, e o endereço
`http://localhost:5174/auth/callback` cadastrado no Core para o cliente `mostra-ai-web`.

## Verificações

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```

Detalhes de arquitetura, sessões e convenções: `AGENTS.md`. Plano da fase F2b: `REESTRUTURACAO-ECOSSISTEMA.md`.
