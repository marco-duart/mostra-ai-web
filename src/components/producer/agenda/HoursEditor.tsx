import { useEffect, useMemo, useState } from "react";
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
import {
  useProducerAvailabilityQuery,
  useReplaceProducerAvailabilityMutation,
} from "@/hooks/useProducerAgenda";
import {
  BUFFER_OPTIONS,
  DAY_NAMES,
  HORIZON_OPTIONS,
  NOTICE_OPTIONS,
  STEP_OPTIONS,
  WEEK_ORDER,
  addTurn,
  affectedMessage,
  copyDay,
  durationLabel,
  exceptionLabel,
  groupExceptions,
  previewLines,
  removeTurn,
  sameWeek,
  slotsFromWeek,
  todayKey,
  toggleDay,
  turnsError,
  updateTurn,
  weekFromSlots,
  weekHasError,
  type CalendarKind,
  type WeekDraft,
} from "@/lib/agenda-logic";
import { agendaService, type BookingSettings, type CalendarInput } from "@/services/agenda.service";
import type { UUID } from "@/types/producer";
import { parseApiMessage } from "@/utils/apiMessage";
import { Box, Chip, ErrorText, PickerInput, Row, Select, Stack } from "./ui";

function WeekEditor({ locationId }: { locationId: UUID }) {
  const query = useProducerAvailabilityQuery(locationId);
  const save = useReplaceProducerAvailabilityMutation();
  const saved = useMemo(() => (query.data ? weekFromSlots(query.data) : null), [query.data]);
  const [draft, setDraft] = useState<WeekDraft | null>(null);
  useEffect(() => setDraft(saved), [saved]);

  if (query.isError)
    return <ErrorText role="alert">Não foi possível carregar os horários.</ErrorText>;
  if (!draft || !saved) return <ProducerMuted>Carregando horários...</ProducerMuted>;

  const changed = !sameWeek(draft, saved);
  const invalid = weekHasError(draft);
  const onSave = async () => {
    try {
      await save.mutateAsync({ locationId, slots: slotsFromWeek(draft) });
      toast.success("Horários salvos.");
    } catch (err) {
      toast.error(parseApiMessage(err));
    }
  };

  return (
    <Stack>
      {WEEK_ORDER.map((day) => {
        const turns = draft[day];
        const open = turns.length > 0;
        const error = turnsError(turns);
        return (
          <Box key={day}>
            <Row css={{ justifyContent: "space-between" }}>
              <strong>{DAY_NAMES[day]}</strong>
              <Chip
                role="switch"
                aria-checked={open}
                aria-label={`${DAY_NAMES[day]}: atende`}
                selected={open}
                onClick={() => setDraft(toggleDay(draft, day, !open))}
              >
                {open ? "Aberto" : "Fechado"}
              </Chip>
            </Row>
            {turns.map((turn, index) => (
              <Row key={index} css={{ flexWrap: "nowrap" }}>
                <PickerInput
                  type="time"
                  aria-label={`${DAY_NAMES[day]}: início`}
                  value={turn.start}
                  onChange={(e) =>
                    setDraft(updateTurn(draft, day, index, { start: e.target.value }))
                  }
                />
                <span>às</span>
                <PickerInput
                  type="time"
                  aria-label={`${DAY_NAMES[day]}: fim`}
                  value={turn.end}
                  onChange={(e) => setDraft(updateTurn(draft, day, index, { end: e.target.value }))}
                />
                <Chip
                  aria-label={`Remover horário de ${DAY_NAMES[day]}`}
                  onClick={() => setDraft(removeTurn(draft, day, index))}
                >
                  ×
                </Chip>
              </Row>
            ))}
            {error ? <ErrorText role="alert">{error}</ErrorText> : null}
            {open ? (
              <Row>
                <Chip onClick={() => setDraft(addTurn(draft, day))}>+ outro turno</Chip>
                <Chip onClick={() => setDraft(copyDay(draft, day, "weekdays"))}>
                  Copiar para dias úteis
                </Chip>
                <Chip onClick={() => setDraft(copyDay(draft, day, "all"))}>Copiar para todos</Chip>
              </Row>
            ) : null}
          </Box>
        );
      })}

      <Box>
        <strong>Como o cliente vê</strong>
        {previewLines(draft).map((line) => (
          <Row key={line.day} css={{ justifyContent: "space-between" }}>
            <span>{line.day}</span>
            <ProducerMuted>{line.text}</ProducerMuted>
          </Row>
        ))}
      </Box>

      <Button onClick={() => void onSave()} disabled={!changed || invalid || save.isPending}>
        {save.isPending ? "Salvando..." : changed ? "Salvar horários" : "Horários salvos"}
      </Button>
      {changed ? (
        <Button variant="ghost" onClick={() => setDraft(saved)}>
          Desfazer alterações
        </Button>
      ) : null}
    </Stack>
  );
}

const KINDS: { value: CalendarKind; label: string }[] = [
  { value: "CLOSED", label: "Folga ou feriado" },
  { value: "HOURS", label: "Horário especial" },
  { value: "BLOCK", label: "Bloquear um intervalo" },
];

function Exceptions({ locationId }: { locationId: UUID }) {
  const ready = useProducerReady();
  const qc = useQueryClient();
  const key = ["producer", "locations", locationId, "calendar"];
  const query = useQuery({
    queryKey: key,
    queryFn: () => agendaService.listCalendar(locationId),
    enabled: ready,
  });
  const [kind, setKind] = useState<CalendarKind>("CLOSED");
  const [date, setDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [start, setStart] = useState("12:00");
  const [end, setEnd] = useState("13:00");
  const [note, setNote] = useState("");

  const add = useMutation({
    mutationFn: (input: CalendarInput) => agendaService.addCalendar(locationId, input),
    onSuccess: (affected) => {
      void qc.invalidateQueries({ queryKey: key });
      toast.success("Pronto. Os clientes já veem a mudança.");
      const warning = affectedMessage(affected);
      if (warning) window.alert(warning);
      setDate("");
      setEndDate("");
      setNote("");
    },
    onError: (err) => toast.error(parseApiMessage(err)),
  });
  const remove = useMutation({
    mutationFn: (ids: string[]) => agendaService.removeCalendar(locationId, ids),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
    onError: (err) => toast.error(parseApiMessage(err)),
  });

  const timed = kind !== "CLOSED";
  const timeError = timed ? turnsError([{ start, end }]) : null;
  const groups = groupExceptions(query.data ?? []);

  return (
    <Stack>
      <Button
        variant="secondary"
        disabled={add.isPending}
        onClick={() => {
          if (window.confirm("Fechar a agenda hoje? Ninguém poderá marcar para hoje.")) {
            add.mutate({ kind: "CLOSED", date: todayKey(), note: "Fechado hoje" });
          }
        }}
      >
        Fechado hoje
      </Button>

      <Box>
        <strong>Nova exceção</strong>
        <Row>
          {KINDS.map((option) => (
            <Chip
              key={option.value}
              selected={kind === option.value}
              aria-pressed={kind === option.value}
              onClick={() => setKind(option.value)}
            >
              {option.label}
            </Chip>
          ))}
        </Row>
        <Row>
          <label>
            <ProducerMuted>Dia</ProducerMuted>
            <PickerInput
              type="date"
              min={todayKey()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            <ProducerMuted>Até (opcional)</ProducerMuted>
            <PickerInput
              type="date"
              min={date || todayKey()}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>
        </Row>
        {timed ? (
          <Row css={{ flexWrap: "nowrap" }}>
            <PickerInput
              type="time"
              aria-label="Início"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
            <span>às</span>
            <PickerInput
              type="time"
              aria-label="Fim"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </Row>
        ) : null}
        {timeError ? <ErrorText role="alert">{timeError}</ErrorText> : null}
        <Input
          aria-label="Observação (opcional)"
          placeholder="Observação (opcional): feriado, médico..."
          maxLength={120}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <Button
          size="sm"
          disabled={!date || timeError !== null || add.isPending}
          onClick={() =>
            add.mutate({
              kind,
              date,
              end_date: endDate || undefined,
              turns: timed ? [{ start, end }] : undefined,
              note: note.trim() || undefined,
            })
          }
        >
          {date ? "Adicionar" : "Escolha o dia"}
        </Button>
      </Box>

      {query.isPending ? (
        <ProducerMuted>Carregando...</ProducerMuted>
      ) : query.isError ? (
        <ErrorText role="alert">Não foi possível carregar as exceções.</ErrorText>
      ) : groups.length === 0 ? (
        <ProducerMuted>Nenhuma folga ou bloqueio marcado.</ProducerMuted>
      ) : (
        groups.map((group) => {
          const label = exceptionLabel(group);
          return (
            <Box key={group.key}>
              <Row css={{ justifyContent: "space-between" }}>
                <div>
                  <strong>{label.when}</strong>
                  <ProducerMuted>{label.what}</ProducerMuted>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(group.ids)}
                >
                  Remover
                </Button>
              </Row>
            </Box>
          );
        })
      )}
    </Stack>
  );
}

const RULES: {
  field: keyof BookingSettings;
  label: string;
  options: number[];
  format: (value: number) => string;
}[] = [
  {
    field: "buffer_minutes",
    label: "Intervalo entre atendimentos",
    options: BUFFER_OPTIONS,
    format: durationLabel,
  },
  {
    field: "min_notice_minutes",
    label: "Com quanta antecedência o cliente precisa marcar",
    options: NOTICE_OPTIONS,
    format: durationLabel,
  },
  {
    field: "max_days_ahead",
    label: "Até quando a agenda fica aberta",
    options: HORIZON_OPTIONS,
    format: (v) => `${v} dias`,
  },
  {
    field: "slot_step_minutes",
    label: "Mostrar horários de quanto em quanto tempo",
    options: STEP_OPTIONS,
    format: durationLabel,
  },
];

function Rules({ locationId }: { locationId: UUID }) {
  const ready = useProducerReady();
  const qc = useQueryClient();
  const key = ["producer", "locations", locationId, "booking-settings"];
  const query = useQuery({
    queryKey: key,
    queryFn: () => agendaService.getSettings(locationId),
    enabled: ready,
  });
  const save = useMutation({
    mutationFn: (settings: BookingSettings) => agendaService.saveSettings(locationId, settings),
    onSuccess: (data) => {
      qc.setQueryData(key, data);
      toast.success("Regra salva.");
    },
    onError: (err) => toast.error(parseApiMessage(err)),
  });

  const settings = query.data;
  if (query.isError)
    return <ErrorText role="alert">Não foi possível carregar as regras.</ErrorText>;
  if (!settings) return <ProducerMuted>Carregando...</ProducerMuted>;

  return (
    <Stack>
      {RULES.map((rule) => (
        <label key={rule.field}>
          <ProducerMuted>{rule.label}</ProducerMuted>
          <Select
            value={settings[rule.field]}
            disabled={save.isPending}
            onChange={(e) => save.mutate({ ...settings, [rule.field]: Number(e.target.value) })}
          >
            {[...new Set([...rule.options, settings[rule.field]])]
              .sort((a, b) => a - b)
              .map((value) => (
                <option key={value} value={value}>
                  {rule.format(value)}
                </option>
              ))}
          </Select>
        </label>
      ))}
    </Stack>
  );
}

export function HoursEditor({ locationId }: { locationId: UUID }) {
  return (
    <>
      <ProducerCard>
        <ProducerSectionTitle>Horário de atendimento</ProducerSectionTitle>
        <ProducerMuted style={{ marginBottom: 12 }}>
          Ligue os dias em que você atende. Os clientes só conseguem marcar dentro destes horários.
        </ProducerMuted>
        <WeekEditor key={locationId} locationId={locationId} />
      </ProducerCard>
      <ProducerCard>
        <ProducerSectionTitle>Folgas, feriados e bloqueios</ProducerSectionTitle>
        <Exceptions key={locationId} locationId={locationId} />
      </ProducerCard>
      <ProducerCard>
        <ProducerSectionTitle>Regras da agenda</ProducerSectionTitle>
        <Rules key={locationId} locationId={locationId} />
      </ProducerCard>
    </>
  );
}
