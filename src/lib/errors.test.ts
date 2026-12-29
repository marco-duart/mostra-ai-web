import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  apiErrorCode,
  apiErrorMessage,
  apiValidationMessages,
  isNetworkError,
  orgProblemFromError,
  parsePlanLimit,
  planLimitText,
} from "./errors.ts";

const apiError = (status: number, data: Record<string, unknown>) => ({
  response: { status, data },
});

describe("limites do plano (403 PLAN_LIMIT)", () => {
  const limit = apiError(403, {
    code: "PLAN_LIMIT",
    feature: "catalog.max_products",
    limit: 30,
    current: 30,
    message: "Disponível com o Suporte Axis.",
  });

  it("lê feature, limit e current", () => {
    assert.deepEqual(parsePlanLimit(limit), {
      feature: "catalog.max_products",
      limit: 30,
      current: 30,
    });
  });
  it("outros 403 e outros erros não são limite do plano", () => {
    assert.equal(parsePlanLimit(apiError(403, { code: "FORBIDDEN" })), null);
    assert.equal(parsePlanLimit(apiError(400, { code: "PLAN_LIMIT" })), null);
    assert.equal(parsePlanLimit(new Error("x")), null);
  });
  it("explica o limite com as palavras do comerciante", () => {
    assert.equal(
      planLimitText({ feature: "catalog.max_products", limit: 30, current: 30 }),
      "Você chegou ao limite de 30 produtos do seu plano.",
    );
    assert.equal(
      planLimitText({ feature: "mostra-ai.max_tables", limit: 2, current: 2 }),
      "Você chegou ao limite de 2 mesas do seu plano.",
    );
    assert.equal(
      planLimitText({ feature: "org.max_members", limit: 3, current: 3 }),
      "Você chegou ao limite de 3 pessoas na equipe do seu plano.",
    );
  });
  it("função desligada (sem número) e chave desconhecida também têm texto amigável", () => {
    assert.equal(
      planLimitText({ feature: "mostra-ai.comanda", limit: null, current: null }),
      "A comanda digital está disponível só no Suporte Axis.",
    );
    assert.equal(
      planLimitText({ feature: "chave.nova", limit: null, current: null }),
      "Este recurso está disponível só no Suporte Axis.",
    );
  });
  it("a mensagem mostrada à pessoa usa o texto amigável, sem 'PLAN_LIMIT'", () => {
    const text = apiErrorMessage(limit);
    assert.match(text, /limite de 30 produtos/);
    assert.match(text, /M\.A\. Axis/);
    assert.doesNotMatch(text, /PLAN_LIMIT/);
  });
});

describe("problemas da empresa em uso", () => {
  it("mapeia cada código do contrato (§3.1) para o seu estado", () => {
    assert.equal(orgProblemFromError(apiError(423, { code: "ORG_SUSPENDED" })), "suspended");
    assert.equal(orgProblemFromError(apiError(409, { code: "APP_NOT_ACTIVE" })), "app-inactive");
    assert.equal(orgProblemFromError(apiError(403, { code: "NOT_A_MEMBER" })), "not-a-member");
    assert.equal(orgProblemFromError(apiError(400, { code: "ORG_REQUIRED" })), "org-required");
  });
  it("outros erros não mudam a empresa", () => {
    assert.equal(orgProblemFromError(apiError(403, { code: "FORBIDDEN" })), null);
    assert.equal(orgProblemFromError(apiError(409, { code: "COMANDA_OPEN" })), null);
    assert.equal(orgProblemFromError(apiError(409, { code: "ORG_SUSPENDED" })), null);
    assert.equal(orgProblemFromError({}), null);
  });
});

describe("mensagens de erro da API", () => {
  it("lê o código do servidor", () => {
    assert.equal(apiErrorCode(apiError(503, { code: "MAAXIS_UNAVAILABLE" })), "MAAXIS_UNAVAILABLE");
  });
  it("erros de conta têm texto próprio, em linguagem simples", () => {
    assert.match(
      apiErrorMessage(apiError(503, { code: "MAAXIS_UNAVAILABLE" })),
      /acessar sua conta/,
    );
    assert.match(apiErrorMessage(apiError(423, { code: "ORG_SUSPENDED" })), /suspensa/);
    assert.match(apiErrorMessage(apiError(409, { code: "ORG_DOCUMENT_TAKEN" })), /CPF ou CNPJ/);
    assert.match(apiErrorMessage(apiError(401, { code: "ACCOUNT_DISABLED" })), /desativada/);
  });
  it("os outros erros seguem a mensagem do servidor", () => {
    assert.equal(apiErrorMessage(apiError(409, { message: "Nome repetido." })), "Nome repetido.");
    assert.equal(apiErrorMessage(apiError(400, { message: ["a", "b"] })), "a");
    assert.equal(apiErrorMessage(apiError(400, { message: { message: ["x"] } })), "x");
    assert.equal(
      apiErrorMessage(apiError(429, {})),
      "Muitas tentativas em pouco tempo. Aguarde um pouco e tente de novo.",
    );
    assert.equal(apiErrorMessage({}, "padrão"), "padrão");
  });
  it("sem resposta do servidor, fala de conexão", () => {
    const offline = { request: {}, message: "Network Error" };
    assert.equal(isNetworkError(offline), true);
    assert.match(apiErrorMessage(offline), /Sem conexão/);
  });
});

describe("mensagens de validação (400)", () => {
  it("lê a lista de `message` no formato atual", () => {
    assert.deepEqual(apiValidationMessages(apiError(400, { message: ["a", "b"] })), ["a", "b"]);
  });
  it("ainda lê o formato antigo, com a lista dentro de `message.message`", () => {
    assert.deepEqual(apiValidationMessages(apiError(400, { message: { message: ["a"] } })), ["a"]);
  });
  it("texto solto vira lista de um item e corpo sem mensagem vira lista vazia", () => {
    assert.deepEqual(apiValidationMessages(apiError(400, { message: "Dados inválidos" })), [
      "Dados inválidos",
    ]);
    assert.deepEqual(apiValidationMessages(apiError(400, {})), []);
    assert.deepEqual(apiValidationMessages({}), []);
  });
});
