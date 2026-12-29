import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  ProducerCard,
  ProducerMuted,
  ProducerSectionTitle,
} from "@/components/producer/ProducerUI";
import { useProducerReady } from "@/contexts/AuthContext";
import { useProducerAppointmentsQuery } from "@/hooks/useProducerAgenda";
import {
  ACTION_LABEL,
  STATUS_LABEL,
  STATUS_ORDER,
  actionsFor,
  addDaysKey,
  agendaDays,
  dayTitle,
  shortDate,
  timeOf,
  todayKey,
  weekdayOf,
  type Action,
  type Status,
} from "@/lib/agenda-logic";
import { agendaService } from "@/services/agenda.service";
import { producerService } from "@/services/producer.service";
import type { Appointment } from "@/types/producer";
import { parseApiMessage } from "@/utils/apiMessage";
import { Box, Chip, ErrorText, PickerInput, Row, Stack } from "./ui";

const STATUS_COLOR: Record<Status, string> = {
  PENDING: "#f59e0b",
  CONFIRMED: "#22c55e",
  COMPLETED: "#93c5fd",
  CANCELED: "#a1a1aa",
  REJECTED: "#f87171",
};

type Panel = Exclude<Action, "complete"> | null;

/** O que abre embaixo do cartão: motivo, prazo do orçamento ou novo horário. */
function ActionPanel({
  appointment,
  panel,
  busy,
  onDone,
  onClose,
}: {
  appointment: Appointment;
  panel: Exclude<Panel, null>;
  busy: boolean;
  onDone: (run: () => Promise<unknown>, success: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [date, setDate] = useState(appointment.startsAt?.slice(0, 10) ?? todayKey());
  const [time, setTime] = useState("");
  const slots = useQuery({
    queryKey: ["producer", "appointments", appointment.id, "slots", date],
    queryFn: () => agendaService.rescheduleSlots(appointment.id, date),
    enabled: panel === "reschedule" && date !== "",
  });

  if (panel === "confirm") {
    return (
      <Stack>
        <ProducerMuted>Para quando fica pronto? O cliente recebe essa previsão.</ProducerMuted>
        <Row>
          <PickerInput
            type="date"
            aria-label="Data prevista"
            min={todayKey()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <PickerInput
            type="time"
            aria-label="Hora prevista"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </Row>
        <Row>
          <Button
            size="sm"
            disabled={busy || !date || !time}
            onClick={() =>
              onDone(
                () => producerService.confirmAppointment(appointment.id, `${date}T${time}:00.000Z`),
                "Orçamento confirmado.",
              )
            }
          >
            Confirmar com esse prazo
          </Button>
          <Button size="sm" variant="ghost" onClick={onClose}>
            Voltar
          </Button>
        </Row>
      </Stack>
    );
  }

  if (panel === "reschedule") {
    return (
      <Stack>
        <Row>
          <PickerInput
            type="date"
            aria-label="Novo dia"
            min={todayKey()}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setTime("");
            }}
          />
          <PickerInput
            type="time"
            aria-label="Novo horário (pode ser fora do expediente)"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </Row>
        {slots.isFetching ? <ProducerMuted>Procurando horários livres...</ProducerMuted> : null}
        {slots.data && slots.data.length === 0 ? (
          <ProducerMuted>
            Sem horário livre nesse dia. Escolha outro ou digite a hora.
          </ProducerMuted>
        ) : null}
        <Row>
          {(slots.data ?? []).map((slot) => (
            <Chip
              key={slot}
              type="button"
              selected={slot === time}
              aria-pressed={slot === time}
              onClick={() => setTime(slot)}
            >
              {slot}
            </Chip>
          ))}
        </Row>
        <Row>
          <Button
            size="sm"
            disabled={busy || !date || !time}
            onClick={() =>
              onDone(
                () => agendaService.reschedule(appointment.id, `${date}T${time}:00.000Z`),
                "Remarcado. O cliente foi avisado.",
              )
            }
          >
            {time ? `Remarcar para ${shortDate(date)} às ${time}` : "Escolha um horário"}
          </Button>
          <Button size="sm" variant="ghost" onClick={onClose}>
            Voltar
          </Button>
        </Row>
      </Stack>
    );
  }

  const rejecting = panel === "reject";
  return (
    <Stack>
      <Input
        aria-label="Motivo (opcional)"
        placeholder="Motivo (opcional, o cliente vê)"
        maxLength={500}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Row>
        <Button
          size="sm"
          disabled={busy}
          onClick={() =>
            onDone(
              () =>
                rejecting
                  ? producerService.rejectAppointment(appointment.id, text.trim() || undefined)
                  : agendaService.cancel(appointment.id, text.trim() || undefined),
              rejecting ? "Pedido recusado." : "Agendamento cancelado.",
            )
          }
        >
          {rejecting ? "Recusar e avisar o cliente" : "Cancelar e avisar o cliente"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Voltar
        </Button>
      </Row>
    </Stack>
  );
}

function AppointmentCard({ appointment }: { appointment: Appointment }) {
  const qc = useQueryClient();
  const [panel, setPanel] = useState<Panel>(null);
  const run = useMutation({
    mutationFn: (task: () => Promise<unknown>) => task(),
    onSettled: () => qc.invalidateQueries({ queryKey: ["producer", "appointments"] }),
  });

  const done = (task: () => Promise<unknown>, success: string) =>
    run.mutate(task, {
      onSuccess: () => {
        setPanel(null);
        toast.success(success);
      },
      onError: (err) => toast.error(parseApiMessage(err)),
    });

  const act = (action: Action) => {
    if (action === "complete") {
      if (window.confirm("Marcar este atendimento como concluído?")) {
        done(() => agendaService.complete(appointment.id), "Atendimento concluído.");
      }
      return;
    }
    if (action === "confirm" && !appointment.isEstimateRequest) {
      done(
        () => producerService.confirmAppointment(appointment.id),
        "Confirmado. O cliente foi avisado.",
      );
      return;
    }
    setPanel(action);
  };

  const services = appointment.items.map((i) => i.productNameSnapshot).join(", ");
  return (
    <Box css={{ borderLeft: `4px solid ${STATUS_COLOR[appointment.status]}` }}>
      <Row css={{ justifyContent: "space-between" }}>
        <strong>
          {appointment.startsAt
            ? `${timeOf(appointment.startsAt)}${
                appointment.endsAt ? ` às ${timeOf(appointment.endsAt)}` : ""
              }`
            : "Pedido de orçamento"}
        </strong>
        <span style={{ color: STATUS_COLOR[appointment.status], fontSize: 13, fontWeight: 700 }}>
          {STATUS_LABEL[appointment.status]}
        </span>
      </Row>
      <span>
        {appointment.customerName?.trim() || appointment.customerEmail || "Cliente"} · {services}
      </span>
      <ProducerMuted>{appointment.locationName}</ProducerMuted>
      {appointment.customerNotes ? (
        <ProducerMuted>Obs. do cliente: {appointment.customerNotes}</ProducerMuted>
      ) : null}
      {appointment.estimatedCompletionAt ? (
        <ProducerMuted>
          Prazo: {shortDate(appointment.estimatedCompletionAt)} às{" "}
          {timeOf(appointment.estimatedCompletionAt)}
        </ProducerMuted>
      ) : null}
      {panel ? (
        <ActionPanel
          appointment={appointment}
          panel={panel}
          busy={run.isPending}
          onDone={done}
          onClose={() => setPanel(null)}
        />
      ) : (
        <Row>
          {actionsFor(appointment).map((action, index) => (
            <Button
              key={action}
              size="sm"
              variant={index === 0 ? "primary" : "secondary"}
              disabled={run.isPending}
              onClick={() => act(action)}
            >
              {ACTION_LABEL[action]}
            </Button>
          ))}
        </Row>
      )}
    </Box>
  );
}

export function AppointmentsBoard() {
  const ready = useProducerReady();
  const [view, setView] = useState<"day" | "week">("week");
  const [anchor, setAnchor] = useState(() => todayKey());
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [onlyPending, setOnlyPending] = useState(false);

  const from = view === "day" ? anchor : addDaysKey(anchor, -((weekdayOf(anchor) + 6) % 7));
  const to = view === "day" ? anchor : addDaysKey(from, 6);
  const list = useProducerAppointmentsQuery({ from, to });
  // Pendentes de qualquer data: é o que precisa de resposta.
  const pending = useProducerAppointmentsQuery({ status: "PENDING" });

  const source = onlyPending ? pending : list;
  const days = useMemo(
    () => agendaDays(source.data ?? [], onlyPending ? [] : statuses),
    [source.data, statuses, onlyPending],
  );
  const pendingCount = pending.data?.length ?? 0;
  const step = view === "day" ? 1 : 7;

  return (
    <ProducerCard>
      <Stack>
        <ProducerSectionTitle style={{ marginBottom: 0 }}>Agendamentos</ProducerSectionTitle>
        {ready && pendingCount > 0 ? (
          <Box css={{ borderColor: "#f59e0b" }} role="status">
            <Row css={{ justifyContent: "space-between" }}>
              <strong>
                {pendingCount === 1
                  ? "1 pedido esperando a sua resposta"
                  : `${pendingCount} pedidos esperando a sua resposta`}
              </strong>
              <Button size="sm" onClick={() => setOnlyPending((v) => !v)}>
                {onlyPending ? "Voltar à agenda" : "Responder agora"}
              </Button>
            </Row>
          </Box>
        ) : null}

        {onlyPending ? null : (
          <>
            <Row>
              {(["day", "week"] as const).map((value) => (
                <Chip
                  key={value}
                  selected={view === value}
                  aria-pressed={view === value}
                  onClick={() => setView(value)}
                >
                  {value === "day" ? "Dia" : "Semana"}
                </Chip>
              ))}
              <Chip onClick={() => setAnchor(todayKey())}>Hoje</Chip>
            </Row>
            <Row css={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
              <Chip aria-label="Anterior" onClick={() => setAnchor(addDaysKey(anchor, -step))}>
                ‹
              </Chip>
              <strong style={{ textAlign: "center" }}>
                {view === "day" ? dayTitle(anchor) : `${shortDate(from)} a ${shortDate(to)}`}
              </strong>
              <Chip aria-label="Próximo" onClick={() => setAnchor(addDaysKey(anchor, step))}>
                ›
              </Chip>
            </Row>
            <Row aria-label="Filtrar por situação">
              {STATUS_ORDER.map((status) => {
                const on = statuses.includes(status);
                return (
                  <Chip
                    key={status}
                    selected={on}
                    aria-pressed={on}
                    onClick={() =>
                      setStatuses((current) =>
                        on ? current.filter((s) => s !== status) : [...current, status],
                      )
                    }
                  >
                    {STATUS_LABEL[status]}
                  </Chip>
                );
              })}
            </Row>
          </>
        )}

        {source.isPending ? (
          <ProducerMuted>Carregando agendamentos...</ProducerMuted>
        ) : source.isError ? (
          <Stack>
            <ErrorText role="alert">Não foi possível carregar os agendamentos.</ErrorText>
            <Button size="sm" variant="secondary" onClick={() => void source.refetch()}>
              Tentar de novo
            </Button>
          </Stack>
        ) : days.length === 0 ? (
          <ProducerMuted>
            {statuses.length
              ? "Nada com esse filtro no período."
              : "Nenhum agendamento no período."}
          </ProducerMuted>
        ) : (
          days.map((day) => (
            <Stack key={day.date}>
              <ProducerMuted style={{ fontWeight: 700 }}>{dayTitle(day.date)}</ProducerMuted>
              {day.data.map((appointment) => (
                <AppointmentCard key={appointment.id} appointment={appointment} />
              ))}
            </Stack>
          ))
        )}
      </Stack>
    </ProducerCard>
  );
}
