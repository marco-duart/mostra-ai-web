import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { accountPageUrl, deletedNotice, isDeletionConfirmed } from "./account.ts";

describe("conta do cliente", () => {
  it("minha conta abre a página do site no portal, nunca a raiz", () => {
    for (const base of ["https://conta.ma-axis.com.br/", "https://conta.ma-axis.com.br"]) {
      assert.equal(
        accountPageUrl(base, "mostra-ai-web"),
        "https://conta.ma-axis.com.br/conta/mostra-ai-web",
      );
    }
  });

  it("só confirma a exclusão com a palavra em maiúsculas", () => {
    assert.equal(isDeletionConfirmed(" EXCLUIR "), true);
    for (const typed of ["", "excluir", "EXCLUI"]) {
      assert.equal(isDeletionConfirmed(typed), false, typed);
    }
  });

  it("o aviso final diz se o login também foi apagado", () => {
    assert.match(deletedNotice(true), /login também/);
    assert.match(deletedNotice(false), /continuam valendo/);
    assert.doesNotMatch(deletedNotice(true) + deletedNotice(false), /Conta Maaxis/i);
  });
});
