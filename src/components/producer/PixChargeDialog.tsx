import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { PlanLimitNotice } from "@/components/producer/PlanLimitNotice";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  useCancelProducerPixMutation,
  useCreateProducerPixMutation,
  useReloadProducerComandas,
} from "@/hooks/useProducerComandas";
import {
  classifyPixError,
  describePix,
  formatCents,
  isPixInProgress,
  pixPollDelay,
  pixValidityLabel,
  PIX_POLL_INTERVAL_MS,
  validatePayerEmail,
  type PixError,
  type PixTone,
} from "@/lib/pix";
import { comandaService } from "@/services/comanda.service";
import type { PixCharge, PixInfo } from "@/types/payments";

type Phase =
  | { name: "loading" }
  | { name: "payer"; message: string | null }
  | { name: "ready"; charge: PixCharge }
  | { name: "error"; error: PixError };

const TONE_COLOR: Record<PixTone, string> = {
  info: "#93c5fd",
  success: "#22c55e",
  warning: "#f59e0b",
  danger: "#ef4444",
  muted: "#a1a1aa",
};

const overlayStyle = {
  position: "fixed",
  inset: 0,
  zIndex: 1000,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
  backgroundColor: "rgba(0,0,0,0.65)",
} as const;

const panelStyle = {
  width: "100%",
  maxWidth: 420,
  maxHeight: "90dvh",
  overflowY: "auto",
  display: "grid",
  gap: 14,
  padding: 20,
  borderRadius: 16,
  backgroundColor: "#18181b",
  border: "1px solid rgba(255,255,255,0.08)",
  color: "#f5f5f7",
} as const;

/**
 * Folha "Cobrar no Pix" da comanda fechada: gera (ou reabre) o Pix, mostra QR e copia-e-cola, acompanha o pagamento
 * (consulta a cada 5 s por até 2 min enquanto aberta e visível) e deixa cancelar. Os dados de cobrança ficam só
 * no estado desta tela: nada em log, armazenamento ou endereço.
 */
export function PixChargeDialog({
  comandaId,
  onClose,
}: {
  comandaId: string;
  onClose: () => void;
}) {
  const create = useCreateProducerPixMutation();
  const cancel = useCancelProducerPixMutation();
  const reload = useReloadProducerComandas();
  const [phase, setPhase] = useState<Phase>({ name: "loading" });
  const [email, setEmail] = useState("");
  const [payerName, setPayerName] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [latest, setLatest] = useState<PixInfo | null>(null);
  const [autoStopped, setAutoStopped] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const started = useRef(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  const charge = phase.name === "ready" ? phase.charge : null;
  const pix = latest ?? charge?.pix ?? null;
  const status = pix?.status ?? null;

  const start = useCallback(
    async (payerEmail?: string, name?: string) => {
      setPhase({ name: "loading" });
      setLatest(null);
      setAutoStopped(false);
      try {
        const result = await create.mutateAsync({
          id: comandaId,
          email: payerEmail,
          payerName: name,
        });
        setNow(Date.now());
        setPhase({ name: "ready", charge: result });
      } catch (err) {
        const error = classifyPixError(err);
        if (error.reload) void reload();
        if (error.kind === "payer-required") {
          // Na repetição com e-mail já informado, o servidor ainda quer outro: mostra o motivo.
          setPhase({ name: "payer", message: payerEmail ? error.message : null });
        } else {
          setPhase({ name: "error", error });
        }
      }
    },
    [comandaId, create, reload],
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  }, [start]);

  // Foco no botão "Fechar" só ao abrir; Esc fecha (o `onClose` mais recente fica numa ref para não refazer o efeito).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const state = await comandaService.getPix(comandaId);
      if (state.pix) {
        setLatest(state.pix);
        setNow(Date.now());
        if (!isPixInProgress(state.pix.status)) void reload();
      }
    } catch {
      // A consulta falhou: a comanda e o Pix seguem como estavam; tenta de novo no próximo ciclo.
    } finally {
      setRefreshing(false);
    }
  }, [comandaId, reload]);

  // Consulta automática: a cada 5 s, por até 2 min, só com a aba visível.
  const inProgress = phase.name === "ready" && isPixInProgress(status);
  useEffect(() => {
    if (!inProgress) return;
    const since = Date.now();
    const timer = setInterval(() => {
      if (pixPollDelay("PENDING", Date.now() - since) === false) {
        clearInterval(timer);
        setAutoStopped(true);
        return;
      }
      if (document.visibilityState === "visible") void refresh();
    }, PIX_POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [inProgress, refresh]);

  const onCopy = async () => {
    if (!charge?.copyPaste) return;
    try {
      await navigator.clipboard.writeText(charge.copyPaste);
      toast.success("Código Pix copiado.");
    } catch {
      window.prompt("Copie o código Pix:", charge.copyPaste);
    }
  };

  const onCancel = async () => {
    if (
      !window.confirm("Cancelar este Pix? Quem ainda não pagou não conseguirá mais pagar por ele.")
    ) {
      return;
    }
    try {
      const result = await cancel.mutateAsync(comandaId);
      if (result) setLatest(result);
      toast.success("Pix cancelado.");
    } catch (err) {
      const error = classifyPixError(err);
      toast.error(error.message);
      if (error.reload) {
        void reload();
        await refresh();
      }
    }
  };

  const onPayerSubmit = (event: FormEvent) => {
    event.preventDefault();
    const checked = validatePayerEmail(email);
    if (!checked.ok) {
      setEmailError(checked.error);
      return;
    }
    setEmailError(null);
    void start(checked.email, payerName);
  };

  const view = pix
    ? describePix(pix.status, Boolean(charge?.copyPaste || charge?.qrDataUri))
    : null;
  const validity = pix && pix.status === "PENDING" ? pixValidityLabel(pix.expiresAt, now) : null;

  return (
    <div style={overlayStyle} onClick={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pix-dialog-title"
        style={panelStyle}
        onClick={(event) => event.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong id="pix-dialog-title" style={{ fontSize: 18 }}>
            Cobrar no Pix
          </strong>
          <Button ref={closeRef} size="sm" variant="ghost" onClick={onClose}>
            Fechar
          </Button>
        </div>

        {phase.name === "loading" ? <p style={{ margin: 0 }}>Gerando o Pix...</p> : null}

        {phase.name === "payer" ? (
          <form onSubmit={onPayerSubmit} style={{ display: "grid", gap: 10 }}>
            <p style={{ margin: 0 }}>
              {phase.message ?? "Para gerar o Pix, informe o e-mail de quem vai pagar."}
            </p>
            <Input
              type="email"
              inputMode="email"
              autoComplete="off"
              placeholder="email@exemplo.com"
              aria-label="E-mail de quem vai pagar"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <Input
              autoComplete="off"
              placeholder="Nome de quem vai pagar (opcional)"
              aria-label="Nome de quem vai pagar (opcional)"
              value={payerName}
              onChange={(event) => setPayerName(event.target.value)}
            />
            {emailError ? (
              <p role="alert" style={{ margin: 0, color: "#ef4444" }}>
                {emailError}
              </p>
            ) : null}
            <Button type="submit">Gerar Pix</Button>
          </form>
        ) : null}

        {phase.name === "error" ? (
          <div style={{ display: "grid", gap: 10 }}>
            {phase.error.kind === "plan-limit" && phase.error.planLimit ? (
              <PlanLimitNotice limit={phase.error.planLimit} />
            ) : (
              <p
                role="alert"
                style={{ margin: 0, color: phase.error.paid ? "#22c55e" : "#ef4444" }}
              >
                {phase.error.message}
              </p>
            )}
            {phase.error.kind === "unavailable" ? (
              <Button variant="secondary" onClick={() => void start()}>
                Tentar de novo
              </Button>
            ) : null}
          </div>
        ) : null}

        {phase.name === "ready" && pix && view ? (
          <div style={{ display: "grid", gap: 12, justifyItems: "center", textAlign: "center" }}>
            {view.headline ? (
              <strong style={{ fontSize: 22, color: TONE_COLOR[view.tone] }}>
                {view.headline}
              </strong>
            ) : null}
            <div style={{ fontSize: 28, fontWeight: 700 }}>{formatCents(pix.amountCents)}</div>
            <div style={{ color: TONE_COLOR[view.tone], fontWeight: 600 }} role="status">
              {view.statusLabel}
            </div>
            {view.message ? <p style={{ margin: 0 }}>{view.message}</p> : null}
            {validity ? <div style={{ fontSize: 14, opacity: 0.8 }}>{validity}</div> : null}

            {view.showCode && charge?.qrDataUri ? (
              <img
                src={charge.qrDataUri}
                alt="QR Code do Pix"
                width={240}
                height={240}
                style={{
                  background: "#fff",
                  padding: 12,
                  borderRadius: 12,
                  imageRendering: "pixelated",
                }}
              />
            ) : null}
            {view.showCode && !charge?.qrDataUri ? (
              <p style={{ margin: 0, fontSize: 14, opacity: 0.8 }}>
                O QR Code não está disponível agora. Use o código Pix abaixo.
              </p>
            ) : null}
            {view.showCode && charge?.copyPaste ? (
              <div style={{ display: "grid", gap: 8, width: "100%" }}>
                <code
                  style={{
                    wordBreak: "break-all",
                    fontSize: 12,
                    padding: 8,
                    borderRadius: 8,
                    backgroundColor: "#212125",
                    maxHeight: 84,
                    overflowY: "auto",
                  }}
                >
                  {charge.copyPaste}
                </code>
                <Button onClick={() => void onCopy()}>Copiar código Pix</Button>
              </div>
            ) : null}

            {view.autoRefresh ? (
              <div style={{ display: "grid", gap: 6, width: "100%" }}>
                {autoStopped ? (
                  <span style={{ fontSize: 13, opacity: 0.8 }}>
                    A atualização automática parou. Toque em Atualizar para conferir.
                  </span>
                ) : (
                  <span style={{ fontSize: 13, opacity: 0.8 }}>
                    Conferindo o pagamento sozinho...
                  </span>
                )}
                <Button variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
                  {refreshing ? "Atualizando..." : "Atualizar"}
                </Button>
              </div>
            ) : null}
            {view.canCancel ? (
              <Button variant="ghost" onClick={() => void onCancel()} disabled={cancel.isPending}>
                {cancel.isPending ? "Cancelando..." : "Cancelar Pix"}
              </Button>
            ) : null}
            {view.canRegenerate ? (
              <Button onClick={() => void start()}>Gerar novo Pix</Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
