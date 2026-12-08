import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  JOBS_COLLAPSED_LIMIT,
  closesAtLabel,
  compareJobs,
  formatBrazilDateFixedOffset,
  formatClosesAt,
  jobDetails,
  jobsToShow,
  normalizeJob,
  normalizeJobs,
  safeHttpUrl,
} from "./jobs.ts";
import type { StoreJob } from "../types/domain.ts";

const raw = (over: Record<string, unknown> = {}) => ({
  id: "4821",
  title: "Atendente de balcão",
  location: "Senador Canedo - GO",
  modality: "Presencial",
  regime: "CLT",
  public_url: "https://profyla.app.br/vagas/4821",
  closes_at: "2026-12-20T23:59:59.000Z",
  ...over,
});

const job = (over: Partial<StoreJob> = {}): StoreJob => ({
  id: "1",
  title: "Vaga",
  location: null,
  modality: null,
  regime: null,
  public_url: "https://profyla.app.br/vagas/1",
  closes_at: null,
  ...over,
});

describe("vagas: normalização (tolerância)", () => {
  it("servidor antigo sem o campo, nulo ou de outro tipo vale lista vazia", () => {
    assert.deepEqual(normalizeJobs(undefined), []);
    assert.deepEqual(normalizeJobs(null), []);
    assert.deepEqual(normalizeJobs("vagas"), []);
    assert.deepEqual(normalizeJobs({ 0: raw() }), []);
    assert.deepEqual(normalizeJobs([]), []);
  });

  it("vaga completa passa como veio", () => {
    assert.deepEqual(normalizeJobs([raw()]), [
      {
        id: "4821",
        title: "Atendente de balcão",
        location: "Senador Canedo - GO",
        modality: "Presencial",
        regime: "CLT",
        public_url: "https://profyla.app.br/vagas/4821",
        closes_at: "2026-12-20T23:59:59.000Z",
      },
    ]);
  });

  it("ignora item sem title ou sem public_url, e item que nem é objeto", () => {
    const list = normalizeJobs([
      raw({ id: "1", title: "" }),
      raw({ id: "2", title: "   " }),
      raw({ id: "3", title: 10 }),
      raw({ id: "4", public_url: undefined }),
      raw({ id: "5", public_url: "" }),
      null,
      "texto",
      42,
      raw({ id: "6", title: "Boa" }),
    ]);
    assert.deepEqual(
      list.map((j) => j.id),
      ["6"],
    );
  });

  it("public_url só vale com http ou https", () => {
    assert.equal(safeHttpUrl("https://profyla.app.br/vagas/1"), "https://profyla.app.br/vagas/1");
    assert.equal(safeHttpUrl("http://exemplo.com.br/v"), "http://exemplo.com.br/v");
    assert.equal(safeHttpUrl("  https://exemplo.com.br/v  "), "https://exemplo.com.br/v");
    assert.equal(safeHttpUrl("javascript:alert(1)"), null);
    assert.equal(safeHttpUrl("data:text/html,<b>oi</b>"), null);
    assert.equal(safeHttpUrl("ftp://exemplo.com.br/v"), null);
    assert.equal(safeHttpUrl("mailto:rh@exemplo.com.br"), null);
    assert.equal(safeHttpUrl("//exemplo.com.br/v"), null);
    assert.equal(safeHttpUrl("profyla.app.br/vagas/1"), null);
    assert.equal(safeHttpUrl("https://"), null);
    assert.equal(safeHttpUrl(null), null);
    assert.equal(safeHttpUrl(5), null);
    assert.equal(normalizeJob(raw({ public_url: "javascript:alert(1)" })), null);
  });

  it("campos opcionais ausentes, vazios ou de outro tipo viram null", () => {
    const j = normalizeJob(
      raw({ location: "  ", modality: null, regime: 7, closes_at: undefined }),
    );
    assert.equal(j?.location, null);
    assert.equal(j?.modality, null);
    assert.equal(j?.regime, null);
    assert.equal(j?.closes_at, null);
  });

  it("closes_at inválido vira null; instante válido é mantido", () => {
    assert.equal(normalizeJob(raw({ closes_at: "ontem" }))?.closes_at, null);
    assert.equal(normalizeJob(raw({ closes_at: "2026-13-45T00:00:00Z" }))?.closes_at, null);
    assert.equal(normalizeJob(raw({ closes_at: 1766275199000 }))?.closes_at, null);
    assert.equal(normalizeJob(raw({ closes_at: "" }))?.closes_at, null);
    assert.equal(
      normalizeJob(raw({ closes_at: "2026-12-10T02:59:59.999Z" }))?.closes_at,
      "2026-12-10T02:59:59.999Z",
    );
  });

  it("id vem como texto; sem id usa o link; repetido é descartado", () => {
    assert.equal(normalizeJob(raw({ id: 77 }))?.id, "77");
    assert.equal(normalizeJob(raw({ id: undefined }))?.id, "https://profyla.app.br/vagas/4821");
    const list = normalizeJobs([raw({ id: "1", title: "A" }), raw({ id: "1", title: "B" })]);
    assert.equal(list.length, 1);
    assert.equal(list[0].title, "A");
  });

  it("limpa espaços do título e dos detalhes", () => {
    const j = normalizeJob(raw({ title: "  Caixa ", location: " Goiânia " }));
    assert.equal(j?.title, "Caixa");
    assert.equal(j?.location, "Goiânia");
  });

  it("trava de segurança em 20 vagas", () => {
    const many = Array.from({ length: 30 }, (_, i) => raw({ id: String(i), title: `Vaga ${i}` }));
    assert.equal(normalizeJobs(many).length, 20);
  });
});

describe("vagas: ordem", () => {
  it("prazo mais próximo primeiro, sem prazo por último, depois título", () => {
    const list = normalizeJobs([
      raw({ id: "a", title: "Zelador", closes_at: null }),
      raw({ id: "b", title: "Caixa", closes_at: "2026-12-30T02:59:59.999Z" }),
      raw({ id: "c", title: "Auxiliar", closes_at: null }),
      raw({ id: "d", title: "Barista", closes_at: "2026-12-12T02:59:59.999Z" }),
      raw({ id: "e", title: "Atendente", closes_at: "2026-12-12T02:59:59.999Z" }),
    ]);
    assert.deepEqual(
      list.map((j) => j.id),
      ["e", "d", "b", "c", "a"],
    );
  });

  it("título com acento ordena em pt-BR", () => {
    assert.ok(compareJobs(job({ title: "Água" }), job({ title: "Zelador" })) < 0);
    assert.equal(compareJobs(job({ title: "Igual" }), job({ title: "Igual" })), 0);
  });
});

describe("vagas: data em Brasília", () => {
  it("fim do dia em Brasília cai no dia de Brasília, não no do aparelho", () => {
    // 09/12 23:59:59.999 em Brasília = 10/12 02:59:59.999 UTC
    assert.equal(formatClosesAt("2026-12-10T02:59:59.999Z"), "09/12/2026");
    assert.equal(formatClosesAt("2026-12-10T03:00:00.000Z"), "10/12/2026");
    assert.equal(formatClosesAt("2026-12-20T23:59:59.000Z"), "20/12/2026");
  });

  it("virada de ano e dias de um dígito têm zero à esquerda", () => {
    assert.equal(formatClosesAt("2027-01-01T02:59:59.999Z"), "31/12/2026");
    assert.equal(formatClosesAt("2026-03-05T12:00:00Z"), "05/03/2026");
  });

  it("plano B (UTC-3 fixo) dá o mesmo resultado", () => {
    for (const iso of [
      "2026-12-10T02:59:59.999Z",
      "2026-12-10T03:00:00.000Z",
      "2027-01-01T02:59:59.999Z",
    ]) {
      assert.equal(formatBrazilDateFixedOffset(new Date(iso)), formatClosesAt(iso));
    }
  });

  it("ausente ou inválido não mostra data", () => {
    assert.equal(formatClosesAt(null), null);
    assert.equal(formatClosesAt(undefined), null);
    assert.equal(formatClosesAt(""), null);
    assert.equal(formatClosesAt("ontem"), null);
  });

  it("rótulo 'Inscrições até' só quando há prazo", () => {
    assert.equal(
      closesAtLabel({ closes_at: "2026-12-10T02:59:59.999Z" }),
      "Inscrições até 09/12/2026",
    );
    assert.equal(closesAtLabel({ closes_at: null }), null);
  });
});

describe("vagas: detalhes e limite de 5", () => {
  it("detalhes: local, modalidade e regime que existirem", () => {
    assert.deepEqual(
      jobDetails(job({ location: "Goiânia", modality: "Presencial", regime: "CLT" })),
      ["Goiânia", "Presencial", "CLT"],
    );
    assert.deepEqual(jobDetails(job({ regime: "PJ" })), ["PJ"]);
    assert.deepEqual(jobDetails(job()), []);
  });

  const many = (n: number) => Array.from({ length: n }, (_, i) => job({ id: String(i) }));

  it("até 5 vagas aparecem sem botão", () => {
    assert.equal(JOBS_COLLAPSED_LIMIT, 5);
    for (const n of [0, 1, 5]) {
      const r = jobsToShow(many(n), false);
      assert.equal(r.items.length, n);
      assert.equal(r.hiddenCount, 0);
    }
  });

  it("mais de 5: mostra 5 e conta as escondidas; expandido mostra todas", () => {
    const collapsed = jobsToShow(many(8), false);
    assert.deepEqual(
      collapsed.items.map((j) => j.id),
      ["0", "1", "2", "3", "4"],
    );
    assert.equal(collapsed.hiddenCount, 3);
    const expanded = jobsToShow(many(8), true);
    assert.equal(expanded.items.length, 8);
    assert.equal(expanded.hiddenCount, 0);
    assert.equal(jobsToShow(many(6), false).hiddenCount, 1);
  });
});
