// Roda com `node --test` (Node 23.6+ executa TypeScript sem build).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Me, MeMembership } from "../types/maaxis.ts";
import { resolveSession, type SessionDeps } from "./bootstrap.ts";
import { createCallbackRunner } from "./callback.ts";
import { chooseCurrentOrg, producerOrgs, readStoredOrgId } from "./orgs.ts";
import { clearPendingAction, peekPendingSchedule, savePendingAction } from "./pending-action.ts";
import { decideProducerFlow } from "./producer-flow.ts";
import { recoverFromUnauthorized } from "./recover.ts";
import { requestPolicy } from "./request-policy.ts";
import { safeReturnTo } from "./return-to.ts";
import { clearSignedOut, markSignedOut, wasSignedOut } from "./signed-out-flag.ts";
import type { KeyValueStorage } from "./storage.ts";
import { createAuthStore } from "./store.ts";
import { singleFlight } from "../lib/single-flight.ts";

function memoryStorage(): KeyValueStorage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const apiError = (status: number, code?: string, message = "x") => ({
  response: { status, data: { code, message } },
});

const membership = (
  id: string,
  overrides: Partial<MeMembership> = {},
  setupCompleted = true,
): MeMembership => ({
  organization: {
    id,
    name: `Empresa ${id}`,
    whatsapp: "5562999999999",
    logoUrl: null,
    brand: { primaryColor: "#E4572E", secondaryColor: "#1A1A1A" },
    status: "ACTIVE",
  },
  role: "OWNER",
  appRole: "admin",
  support: false,
  entitlement: null,
  store: { id: `s-${id}`, slug: `loja-${id}`, setupCompleted, isActive: true },
  ...overrides,
});

const me = (overrides: Partial<Me> = {}): Me => ({
  user: { id: "u1", name: "Ana Souza", email: "ana@example.com", phone: null, avatarUrl: null },
  organizations: [],
  pendingActivation: [],
  portalUrl: "http://portal.test",
  ...overrides,
});

describe("safeReturnTo", () => {
  it("aceita só caminhos internos", () => {
    assert.equal(safeReturnTo("/producer/store?x=1"), "/producer/store?x=1");
    assert.equal(safeReturnTo("/loja-do-ze/agendar"), "/loja-do-ze/agendar");
  });
  it("rejeita endereços de outros sites, `//`, barra invertida e valores que não são texto", () => {
    for (const bad of [
      "https://evil.test",
      "//evil.test",
      "/\\evil.test",
      "producer",
      "",
      undefined,
      null,
      42,
    ]) {
      assert.equal(safeReturnTo(bad), "/");
    }
  });
  it("nunca volta para o próprio callback nem para a tela de entrada (laço)", () => {
    assert.equal(safeReturnTo("/auth/callback"), "/");
    assert.equal(safeReturnTo("/auth/callback?code=1"), "/");
    assert.equal(safeReturnTo("/entrar"), "/");
  });
});

describe("volta do login (/auth/callback)", () => {
  it("troca o código uma única vez, mesmo chamado duas vezes (modo estrito), e só então carrega a sessão", async () => {
    const calls: string[] = [];
    const run = createCallbackRunner({
      completeLogin: async () => {
        calls.push("completeLogin");
        return "/loja/agendar";
      },
      startSession: async () => void calls.push("startSession"),
    });
    const [a, b] = await Promise.all([run(), run()]);
    assert.equal(a, "/loja/agendar");
    assert.equal(b, "/loja/agendar");
    assert.deepEqual(calls, ["completeLogin", "startSession"]);
  });

  it("login cancelado ou vencido: rejeita e não carrega a sessão", async () => {
    let started = false;
    const run = createCallbackRunner({
      completeLogin: () => Promise.reject(new Error("access_denied")),
      startSession: async () => void (started = true),
    });
    await assert.rejects(run());
    assert.equal(started, false);
  });
});

describe("resolveSession (primeiro acesso)", () => {
  const deps = (overrides: Partial<SessionDeps>): SessionDeps => ({
    hasSession: async () => true,
    fetchMe: async () => me(),
    ...overrides,
  });

  it("sem tokens: ninguém logado, sem chamar a API", async () => {
    let asked = false;
    const result = await resolveSession(
      deps({
        hasSession: async () => false,
        fetchMe: async () => {
          asked = true;
          return me();
        },
      }),
    );
    assert.deepEqual(result, { status: "signedOut" });
    assert.equal(asked, false);
  });

  it("com tokens: guarda a pessoa e as empresas do /me", async () => {
    const data = me({ organizations: [membership("o1")] });
    assert.deepEqual(await resolveSession(deps({ fetchMe: async () => data })), {
      status: "signedIn",
      me: data,
    });
  });

  it("ACCOUNT_DISABLED: conta desativada", async () => {
    const result = await resolveSession(
      deps({ fetchMe: () => Promise.reject(apiError(401, "ACCOUNT_DISABLED")) }),
    );
    assert.deepEqual(result, { status: "disabled" });
  });

  it("MAAXIS_UNAVAILABLE e erros de rede: login indisponível (tentar de novo)", async () => {
    assert.deepEqual(
      await resolveSession(
        deps({ fetchMe: () => Promise.reject(apiError(503, "MAAXIS_UNAVAILABLE")) }),
      ),
      {
        status: "unavailable",
      },
    );
    assert.deepEqual(
      await resolveSession(deps({ fetchMe: () => Promise.reject(new Error("Network Error")) })),
      {
        status: "unavailable",
      },
    );
  });

  it("UNAUTHENTICATED que sobrou: sessão perdida", async () => {
    const result = await resolveSession(
      deps({ fetchMe: () => Promise.reject(apiError(401, "UNAUTHENTICATED")) }),
    );
    assert.deepEqual(result, { status: "signedOut" });
  });

  it("falha ao ler os tokens guardados: indisponível", async () => {
    const result = await resolveSession(
      deps({ hasSession: () => Promise.reject(new Error("storage")) }),
    );
    assert.deepEqual(result, { status: "unavailable" });
  });
});

describe("401 da API (recoverFromUnauthorized)", () => {
  const make = (token: string | null) => {
    const log: string[] = [];
    return {
      log,
      deps: {
        renew: async () => {
          log.push("renew");
          return token;
        },
        onSessionLost: () => void log.push("lost"),
        onAccountDisabled: () => void log.push("disabled"),
      },
    };
  };

  it("renova e devolve o novo token para repetir a chamada uma vez", async () => {
    const { deps, log } = make("novo");
    assert.equal(await recoverFromUnauthorized("UNAUTHENTICATED", deps), "novo");
    assert.deepEqual(log, ["renew"]);
  });
  it("sem como renovar: sessão perdida (volta para o login)", async () => {
    const { deps, log } = make(null);
    assert.equal(await recoverFromUnauthorized("UNAUTHENTICATED", deps), null);
    assert.deepEqual(log, ["renew", "lost"]);
  });
  it("ACCOUNT_DISABLED: não tenta renovar", async () => {
    const { deps, log } = make("novo");
    assert.equal(await recoverFromUnauthorized("ACCOUNT_DISABLED", deps), null);
    assert.deepEqual(log, ["disabled"]);
  });
});

describe("singleFlight", () => {
  it("chamadas simultâneas dividem a mesma execução; depois dela, uma nova começa", async () => {
    let runs = 0;
    const renew = singleFlight(async () => {
      runs += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `t${runs}`;
    });
    const [a, b] = await Promise.all([renew(), renew()]);
    assert.equal(a, "t1");
    assert.equal(b, "t1");
    assert.equal(await renew(), "t2");
  });
});

describe("escolha da empresa", () => {
  const orgs = [membership("a"), membership("b")];

  it("mantém a empresa lembrada quando a pessoa ainda atua nela", () => {
    assert.equal(chooseCurrentOrg(orgs, "b"), "b");
  });
  it("com uma só empresa, usa ela sem perguntar", () => {
    assert.equal(chooseCurrentOrg([membership("a")], null), "a");
    assert.equal(chooseCurrentOrg([membership("a")], "outra-conta"), "a");
  });
  it("com várias e nenhuma válida lembrada, pede para escolher", () => {
    assert.equal(chooseCurrentOrg(orgs, null), null);
    assert.equal(chooseCurrentOrg(orgs, "de-outra-conta"), null);
  });
  it("o painel só considera empresas em que a pessoa é dono, administradora ou suporte", () => {
    const data = me({
      organizations: [membership("a"), membership("p", { appRole: "partner", role: "MEMBER" })],
    });
    assert.deepEqual(
      producerOrgs(data).map((m) => m.organization.id),
      ["a"],
    );
  });
});

describe("authStore (sessão e empresa em uso)", () => {
  it("lembra a empresa escolhida e só mantém uma escolha válida", () => {
    const storage = memoryStorage();
    const store = createAuthStore(storage);
    const data = me({ organizations: [membership("a"), membership("b")] });

    store.setMe(data);
    assert.equal(store.get().currentOrgId, null); // duas empresas, nenhuma escolhida
    store.selectOrg("b");
    assert.equal(readStoredOrgId(storage), "b");

    // Recarrega a página: a escolha volta.
    const reopened = createAuthStore(storage);
    reopened.setMe(data);
    assert.equal(reopened.get().currentOrgId, "b");

    // Outra conta neste navegador, sem a empresa lembrada.
    const other = createAuthStore(storage);
    other.setMe(me({ organizations: [membership("x"), membership("y")] }));
    assert.equal(other.get().currentOrgId, null);
  });

  it("trocar de empresa ou recarregar a pessoa limpa o problema da empresa anterior", () => {
    const store = createAuthStore(memoryStorage());
    store.setMe(me({ organizations: [membership("a"), membership("b")] }));
    store.selectOrg("a");
    store.setOrgProblem("suspended");
    assert.equal(store.get().orgProblem, "suspended");
    store.selectOrg("b");
    assert.equal(store.get().orgProblem, null);
  });

  it("sair apaga a pessoa e avisa quem está ouvindo", () => {
    const store = createAuthStore(memoryStorage());
    let calls = 0;
    const stop = store.subscribe(() => (calls += 1));
    store.setMe(me({ organizations: [membership("a")] }));
    store.setStatus("signedOut");
    stop();
    store.setStatus("loading");
    assert.equal(calls, 2);
    assert.equal(store.get().me, null);
  });
});

describe("painel do lojista (decideProducerFlow)", () => {
  const flow = (
    data: Me | null,
    overrides: Partial<Parameters<typeof decideProducerFlow>[0]> = {},
  ) =>
    decideProducerFlow({
      status: "signedIn",
      me: data,
      storedOrgId: null,
      problem: null,
      justSignedOut: false,
      ...overrides,
    });

  it("espera descobrir a sessão", () => {
    assert.equal(flow(null, { status: "loading" }).step, "wait");
  });
  it("sem login: vai para a entrada; logo depois de sair, mostra 'Você saiu'", () => {
    assert.equal(flow(null, { status: "signedOut" }).step, "login");
    assert.equal(flow(null, { status: "signedOut", justSignedOut: true }).step, "signed-out-page");
  });
  it("conta desativada e conta Maaxis fora do ar têm tela própria", () => {
    assert.equal(flow(null, { status: "disabled" }).step, "disabled");
    assert.equal(flow(null, { status: "unavailable" }).step, "unavailable");
  });

  describe("primeiro acesso nos três casos", () => {
    it("sem empresa: cadastrar o negócio", () => {
      assert.equal(flow(me()).step, "create-business");
    });
    it("empresa na conta sem o MostraAi: ativar", () => {
      const data = me({
        pendingActivation: [
          { organization: { id: "o1", name: "Bar do Zé", whatsapp: "55", logoUrl: null } },
        ],
      });
      assert.equal(flow(data).step, "activate");
    });
    it("com empresa e o assistente 'O que você vende?' pendente: só o assistente", () => {
      const data = me({ organizations: [membership("o1", {}, false)] });
      assert.deepEqual(flow(data), { step: "setup", orgId: "o1" });
    });
    it("tudo pronto: painel completo", () => {
      assert.deepEqual(flow(me({ organizations: [membership("o1")] })), {
        step: "ready",
        orgId: "o1",
      });
    });
  });

  it("quem só atua como parceiro não tem painel do lojista", () => {
    const data = me({ organizations: [membership("o1", { appRole: "partner", role: "MEMBER" })] });
    assert.equal(flow(data).step, "partner-only");
  });

  it("várias empresas: escolhe a lembrada ou mostra o seletor", () => {
    const data = me({ organizations: [membership("a"), membership("b")] });
    assert.equal(flow(data).step, "choose-org");
    assert.deepEqual(flow(data, { storedOrgId: "b" }), { step: "ready", orgId: "b" });
  });

  it("empresa suspensa (no /me ou pela API) e MostraAi desativado têm tela própria", () => {
    const suspended = membership("o1");
    suspended.organization.status = "SUSPENDED";
    assert.equal(flow(me({ organizations: [suspended] })).step, "suspended");
    const data = me({ organizations: [membership("o1")] });
    assert.equal(flow(data, { problem: "suspended" }).step, "suspended");
    assert.equal(flow(data, { problem: "app-inactive" }).step, "app-inactive");
    assert.equal(flow(data, { problem: "org-required" }).step, "choose-org");
    assert.equal(flow(data, { problem: "not-a-member" }).step, "choose-org");
  });
});

describe("quais pedidos levam login e empresa (requestPolicy)", () => {
  const policy = (url: string) => requestPolicy(url);

  it("rotas do produtor levam Authorization e X-Org-Id", () => {
    for (const url of [
      "/api/v1/producer/store",
      "/api/v1/producer/products?x=1",
      "/api/v1/producer/team",
      "/api/v1/producer/tables/queue",
      "/api/v1/producer/comandas/report",
      "/api/v1/novidades",
    ]) {
      assert.deepEqual(policy(url), { auth: true, org: true }, url);
    }
  });
  it("cadastrar e ativar o negócio levam só o login (ainda não há empresa em uso)", () => {
    assert.deepEqual(policy("/api/v1/producer/organizations"), { auth: true, org: false });
    assert.deepEqual(policy("/api/v1/producer/organizations/abc/activate"), {
      auth: true,
      org: false,
    });
  });
  it("/me e as rotas do cliente levam só o login", () => {
    assert.deepEqual(policy("/api/v1/me"), { auth: true, org: false });
    assert.deepEqual(policy("/api/v1/client/appointments"), { auth: true, org: false });
  });
  it("vitrine, mesa e contato continuam públicos: nada de login nem de empresa", () => {
    for (const url of [
      "/api/v1/public/store/minha-loja",
      "/api/v1/public/store/minha-loja/availability?date=2026-12-10",
      "/api/v1/public/store/minha-loja/contact",
      "/api/v1/public/tables/abc123",
      "/api/v1/public/tables/abc123/attendance",
      "/api/v1/public/contact",
      "https://api.exemplo.com/api/v1/public/store/minha-loja",
    ]) {
      assert.deepEqual(policy(url), { auth: false, org: false }, url);
    }
  });
});

describe("ação pendente da vitrine (agendar sem login)", () => {
  const action = {
    kind: "schedule" as const,
    slug: "loja-do-ze",
    serviceIds: ["s1", "s2"],
    locationId: "l1",
    date: "2026-12-10",
    slot: "14:30",
    notes: "perto do portão",
  };

  it("guarda a seleção e devolve igual na mesma loja, sem apagar ao ler", () => {
    const storage = memoryStorage();
    savePendingAction(storage, action);
    assert.deepEqual(peekPendingSchedule(storage, "loja-do-ze"), action);
    assert.deepEqual(peekPendingSchedule(storage, "loja-do-ze"), action);
  });
  it("não vale para outra loja", () => {
    const storage = memoryStorage();
    savePendingAction(storage, action);
    assert.equal(peekPendingSchedule(storage, "outra-loja"), null);
  });
  it("some depois de concluída", () => {
    const storage = memoryStorage();
    savePendingAction(storage, action);
    clearPendingAction(storage);
    assert.equal(peekPendingSchedule(storage, "loja-do-ze"), null);
  });
  it("dado estragado no armazenamento é ignorado", () => {
    const storage = memoryStorage();
    storage.setItem("mostraai:pendingAction", "{não é json");
    assert.equal(peekPendingSchedule(storage, "loja-do-ze"), null);
    storage.setItem(
      "mostraai:pendingAction",
      JSON.stringify({ kind: "schedule", slug: "loja-do-ze", serviceIds: [1] }),
    );
    assert.equal(peekPendingSchedule(storage, "loja-do-ze"), null);
  });
});

describe("recado de saída", () => {
  it("'Você saiu' atravessa o logout", () => {
    const storage = memoryStorage();
    assert.equal(wasSignedOut(storage), false);
    markSignedOut(storage);
    assert.equal(wasSignedOut(storage), true);
    clearSignedOut(storage);
    assert.equal(wasSignedOut(storage), false);
  });
});
