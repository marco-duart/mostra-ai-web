// "Estamos contratando" (F4): vagas abertas do Profyla que o `mostra-ai-server` devolve em `jobs` na rota pública da loja.
// Sem axios nem navegador: dá para testar com `node --test`.

import type { StoreJob } from "../types/domain.ts";

/** Quantas vagas aparecem antes de "Ver todas as vagas". */
export const JOBS_COLLAPSED_LIMIT = 5;
/** O servidor já limita a 20; aqui é só uma trava de segurança. */
const MAX_JOBS = 20;
/** Todas as lojas ficam em Brasília (mesma premissa do servidor). */
const BRAZIL_TIME_ZONE = "America/Sao_Paulo";

function asText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text ? text : null;
}

/** Só endereços http/https viram link; qualquer outra coisa (javascript:, data:, texto solto) é recusada. */
export function safeHttpUrl(value: unknown): string | null {
  const text = asText(value);
  if (!text) return null;
  try {
    const url = new URL(text);
    return url.protocol === "http:" || url.protocol === "https:" ? text : null;
  } catch {
    return null;
  }
}

function asInstant(value: unknown): string | null {
  const text = asText(value);
  if (!text) return null;
  return Number.isNaN(Date.parse(text)) ? null : text;
}

/** Lê um item de `jobs` com tolerância; `null` quando falta `title` ou um `public_url` http/https. */
export function normalizeJob(raw: unknown): StoreJob | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const title = asText(item.title);
  const publicUrl = safeHttpUrl(item.public_url);
  if (!title || !publicUrl) return null;
  const id =
    typeof item.id === "string" || typeof item.id === "number" ? String(item.id).trim() : "";
  return {
    id: id || publicUrl,
    title,
    location: asText(item.location),
    modality: asText(item.modality),
    regime: asText(item.regime),
    public_url: publicUrl,
    closes_at: asInstant(item.closes_at),
  };
}

/** `closes_at` crescente (sem prazo por último), depois título. Mesma ordem do servidor. */
export function compareJobs(a: StoreJob, b: StoreJob): number {
  const ta = a.closes_at ? Date.parse(a.closes_at) : Number.POSITIVE_INFINITY;
  const tb = b.closes_at ? Date.parse(b.closes_at) : Number.POSITIVE_INFINITY;
  if (ta !== tb) return ta < tb ? -1 : 1;
  return a.title.localeCompare(b.title, "pt-BR");
}

/**
 * `jobs` da resposta da loja -> lista segura para a tela. Campo ausente (servidor antigo), nulo ou de outro tipo vira
 * `[]`; itens quebrados e repetidos (mesmo `id`) são descartados; a ordem é a do servidor.
 */
export function normalizeJobs(raw: unknown): StoreJob[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const jobs: StoreJob[] = [];
  for (const entry of raw) {
    const job = normalizeJob(entry);
    if (!job || seen.has(job.id)) continue;
    seen.add(job.id);
    jobs.push(job);
  }
  return jobs.sort(compareJobs).slice(0, MAX_JOBS);
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Plano B sem `Intl` com fuso: Brasília é UTC-3 o ano todo (sem horário de verão desde 2019). */
export function formatBrazilDateFixedOffset(date: Date): string {
  const shifted = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  return `${pad2(shifted.getUTCDate())}/${pad2(shifted.getUTCMonth() + 1)}/${shifted.getUTCFullYear()}`;
}

/**
 * `closes_at` (instante UTC) -> "dd/mm/aaaa" no dia de Brasília, NUNCA no do aparelho: no Profyla o prazo é o fim do dia
 * em Brasília (ex.: `2026-12-10T02:59:59.999Z` é 09/12). Instante inválido ou ausente -> `null`.
 */
export function formatClosesAt(closesAt: string | null | undefined): string | null {
  if (!closesAt) return null;
  const date = new Date(closesAt);
  if (Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat("pt-BR", {
      timeZone: BRAZIL_TIME_ZONE,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).formatToParts(date);
    const get = (type: string) => parts.find((part) => part.type === type)?.value;
    const day = get("day");
    const month = get("month");
    const year = get("year");
    if (day && month && year) return `${day}/${month}/${year}`;
  } catch {
    // ambiente sem suporte a fuso: cai no plano B
  }
  return formatBrazilDateFixedOffset(date);
}

/** "Inscrições até dd/mm/aaaa", ou `null` quando a vaga não tem prazo. */
export function closesAtLabel(job: Pick<StoreJob, "closes_at">): string | null {
  const date = formatClosesAt(job.closes_at);
  return date ? `Inscrições até ${date}` : null;
}

/** Local, modalidade e regime que existirem, nessa ordem. */
export function jobDetails(job: Pick<StoreJob, "location" | "modality" | "regime">): string[] {
  return [job.location, job.modality, job.regime].filter((part): part is string => !!part);
}

/** Até 5 vagas; com `expanded`, todas. `hiddenCount` alimenta o "Ver todas as vagas (N)". */
export function jobsToShow(
  jobs: StoreJob[],
  expanded: boolean,
): { items: StoreJob[]; hiddenCount: number } {
  if (expanded || jobs.length <= JOBS_COLLAPSED_LIMIT) return { items: jobs, hiddenCount: 0 };
  return {
    items: jobs.slice(0, JOBS_COLLAPSED_LIMIT),
    hiddenCount: jobs.length - JOBS_COLLAPSED_LIMIT,
  };
}
