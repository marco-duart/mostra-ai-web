import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { Info, AlertTriangle, Instagram, MessageCircle } from "lucide-react";
import { styled } from "@/theme/stitches.config";
import { PageContent } from "@/components/layout/PageContent";
import { Section, SectionTitle, Card, Badge } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { FieldError, FieldGroup, FieldLabel, Input, Textarea } from "@/components/ui/Input";
import { LogoSpinner } from "@/components/ui/LogoSpinner";
import { StoreUnavailable } from "@/components/store/StoreUnavailable";
import { useStoreCatalog } from "@/hooks/useStoreCatalog";
import { useAvailability } from "@/hooks/useAvailability";
import { useCreateAppointmentMutation } from "@/hooks/useClientAppointmentMutations";
import { useAuth } from "@/contexts/AuthContext";
import { clearPendingAction, peekPendingSchedule, savePendingAction } from "@/auth/pending-action";
import { sessionStore } from "@/auth/storage";
import {
  appointmentErrorMessage,
  buildAppointmentNotes,
  checkContactPhone,
  combineDateAndSlotToIso,
} from "@/lib/schedule";
import { formatWhatsappHref, getStoreThemeVars, instagramHref } from "@/utils/format";
import type { Product } from "@/types/domain";

type ServiceGroup = "schedulable" | "estimate";

const groupOf = (service: Product): ServiceGroup =>
  service.is_schedulable === true ? "schedulable" : "estimate";

const NEXT_DAYS_COUNT = 21;

function nextDays(count: number): Date[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(today);
    date.setDate(date.getDate() + index);
    return date;
  });
}

function toDateParam(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const WEEKDAY_LABELS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function dateChipLabel(date: Date): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dayMonth = `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
  if (date.getTime() === today.getTime()) return `Hoje, ${dayMonth}`;
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (date.getTime() === tomorrow.getTime()) return `Amanhã, ${dayMonth}`;
  return `${WEEKDAY_LABELS[date.getDay()]}, ${dayMonth}`;
}

const NEXT_DAYS = nextDays(NEXT_DAYS_COUNT);

const CenterState = styled("div", {
  display: "grid",
  placeItems: "center",
  minHeight: "60dvh",
  padding: "$5",
  textAlign: "center",
  color: "$textMuted",
});

const BackLink = styled(Link, {
  display: "inline-flex",
  fontSize: "$sm",
  color: "$textMuted",
  marginBottom: "$3",
  "&:hover": { color: "$primary" },
});

const NoticeBox = styled("div", {
  display: "flex",
  gap: "$2",
  alignItems: "flex-start",
  padding: "$3 $4",
  borderRadius: "$md",
  backgroundColor: "$surfaceAlt",
  border: "1px solid $border",
  fontSize: "$sm",
  color: "$textMuted",
  marginBottom: "$4",
});

const ServiceRow = styled("label", {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "$3",
  padding: "$3 $4",
  borderRadius: "$md",
  border: "1px solid $border",
  backgroundColor: "$surfaceAlt",
  marginBottom: "$2",
  cursor: "pointer",
  variants: {
    disabled: {
      true: { opacity: 0.45, cursor: "not-allowed" },
    },
    selected: {
      true: { borderColor: "$primaryBorder", backgroundColor: "$primarySoft" },
    },
  },
});

const ChipRow = styled("div", {
  display: "flex",
  flexWrap: "wrap",
  gap: "$2",
  marginBottom: "$4",
});

const Chip = styled("button", {
  all: "unset",
  boxSizing: "border-box",
  cursor: "pointer",
  padding: "$2 $4",
  borderRadius: "$pill",
  border: "1px solid $border",
  backgroundColor: "$surfaceAlt",
  fontSize: "$sm",
  fontWeight: "$medium",
  color: "$text",
  variants: {
    selected: {
      true: { backgroundColor: "$primary", color: "$primaryContrast", borderColor: "$primary" },
    },
  },
});

const SuccessTitle = styled("h2", {
  margin: 0,
  marginBottom: "$3",
  fontSize: "$xl",
  fontWeight: "$bold",
});

const ContactLinks = styled("div", {
  display: "flex",
  gap: "$2",
  marginTop: "$4",
  flexWrap: "wrap",
});

const ContactLink = styled("a", {
  display: "inline-flex",
  alignItems: "center",
  gap: "$2",
  padding: "$2 $3",
  borderRadius: "$pill",
  backgroundColor: "$surfaceAlt",
  border: "1px solid $border",
  fontSize: "$sm",
  fontWeight: "$medium",
  color: "$text",
});

const SecondaryLinkButton = styled(Link, {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "$3 $5",
  borderRadius: "$md",
  backgroundColor: "$surfaceAlt",
  border: "1px solid $border",
  fontWeight: "$semibold",
  fontSize: "$md",
  color: "$text",
});

/**
 * Fluxo de "Agendar serviço" no site público. Escolhe serviço(s) → (se
 * agendável) localização/data/horário → confirma. Sem login, a seleção fica
 * guardada no sessionStorage, a pessoa entra (ou cria a conta Maaxis grátis) e,
 * na volta, a seleção é restaurada e enviada. Cria sempre com status PENDING -
 * ver ESPECIFICACAO-AGENDA.md em mostra-ai-server.
 */
export function ScheduleServicePage() {
  const { slug } = useParams<{ slug: string }>();
  const catalogState = useStoreCatalog(slug);

  const { status, user, login, signup, logout } = useAuth();
  const signedIn = status === "signedIn" && user !== null;

  const [selectedGroup, setSelectedGroup] = useState<ServiceGroup | null>(null);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [customerNotes, setCustomerNotes] = useState("");

  const [contactPhone, setContactPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);

  const createAppointmentMutation = useCreateAppointmentMutation();

  const services = useMemo(
    () =>
      catalogState.status === "success"
        ? catalogState.data.menu.flatMap((c) => c.products).filter((p) => p.item_type === "SERVICE")
        : [],
    [catalogState],
  );
  const locations = catalogState.status === "success" ? catalogState.data.locations : [];

  const effectiveLocationId =
    selectedLocationId ?? (locations.length === 1 ? locations[0].id : null);

  const availability = useAvailability(
    slug,
    selectedGroup === "schedulable" ? effectiveLocationId : null,
    selectedGroup === "schedulable" ? selectedDate : null,
    selectedGroup === "schedulable" ? selectedServiceIds : [],
  );

  useEffect(() => {
    if (catalogState.status === "success") {
      document.title = `Agendar serviço · ${catalogState.data.store.name} — MostraAi`;
    }
  }, [catalogState]);

  const toggleService = (service: Product) => {
    const group = groupOf(service);
    if (selectedGroup && selectedGroup !== group) return;
    setSelectedSlot(null);
    setSelectedServiceIds((current) => {
      const next = current.includes(service.id)
        ? current.filter((id) => id !== service.id)
        : [...current, service.id];
      setSelectedGroup(next.length > 0 ? group : null);
      return next;
    });
  };

  const canSubmit =
    Boolean(effectiveLocationId) &&
    selectedServiceIds.length > 0 &&
    (selectedGroup === "estimate" || (selectedGroup === "schedulable" && Boolean(selectedSlot)));

  const hasAccountPhone = checkContactPhone(user?.phone, "").ok;

  type Selection = {
    serviceIds: string[];
    group: ServiceGroup;
    locationId: string;
    date: string | null;
    slot: string | null;
    notes: string;
  };

  const currentSelection = (): Selection | null =>
    canSubmit && effectiveLocationId && selectedGroup
      ? {
          serviceIds: selectedServiceIds,
          group: selectedGroup,
          locationId: effectiveLocationId,
          date: selectedDate,
          slot: selectedSlot,
          notes: customerNotes,
        }
      : null;

  /** Envia o agendamento. Sem WhatsApp na conta, o número digitado vai junto nas observações. */
  async function send(selection: Selection, typedPhone: string): Promise<void> {
    if (catalogState.status !== "success") return;
    const phone = checkContactPhone(user?.phone, typedPhone);
    if (!phone.ok) {
      setPhoneError(phone.error);
      return;
    }
    setPhoneError(null);
    setGlobalError(null);

    const startsAt =
      selection.group === "schedulable" && selection.date && selection.slot
        ? combineDateAndSlotToIso(selection.date, selection.slot)
        : undefined;
    const notes = buildAppointmentNotes(selection.notes, phone.whatsapp);

    try {
      await createAppointmentMutation.mutateAsync({
        store_id: catalogState.data.store.id,
        location_id: selection.locationId,
        service_ids: selection.serviceIds,
        ...(startsAt ? { starts_at: startsAt } : {}),
        ...(notes ? { customer_notes: notes } : {}),
      });
      clearPendingAction(sessionStore());
      setCreated(true);
    } catch (err) {
      setGlobalError(appointmentErrorMessage(err));
    }
  }

  /** Guarda a seleção e vai para a conta Maaxis (entrar ou criar conta grátis); ao voltar, ela é restaurada. */
  function goToLogin(kind: "login" | "signup") {
    const selection = currentSelection();
    if (!selection || !slug) return;
    savePendingAction(sessionStore(), {
      kind: "schedule",
      slug,
      serviceIds: selection.serviceIds,
      locationId: selection.locationId,
      date: selection.date,
      slot: selection.slot,
      notes: selection.notes,
    });
    void (kind === "signup" ? signup : login)(`/${slug}/agendar`);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const selection = currentSelection();
    if (!selection) return;
    if (!signedIn) {
      goToLogin("login");
      return;
    }
    await send(selection, contactPhone);
  }

  // Na volta do login: restaura a seleção guardada e, se não falta nada, envia.
  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current || !slug || catalogState.status !== "success" || !signedIn) return;
    restoredRef.current = true;
    const pending = peekPendingSchedule(sessionStore(), slug);
    if (!pending) return;
    clearPendingAction(sessionStore());

    const picked = services.filter((service) => pending.serviceIds.includes(service.id));
    if (picked.length === 0) return;
    const group = groupOf(picked[0]);
    const sameGroup = picked
      .filter((service) => groupOf(service) === group)
      .map((service) => service.id);
    const locationId =
      pending.locationId && locations.some((location) => location.id === pending.locationId)
        ? pending.locationId
        : locations.length === 1
          ? locations[0].id
          : null;

    setSelectedGroup(group);
    setSelectedServiceIds(sameGroup);
    setSelectedLocationId(locationId);
    setSelectedDate(group === "schedulable" ? pending.date : null);
    setSelectedSlot(group === "schedulable" ? pending.slot : null);
    setCustomerNotes(pending.notes);

    const complete = group === "estimate" || Boolean(pending.date && pending.slot);
    if (!locationId || !complete || !checkContactPhone(user?.phone, "").ok) return;
    void send(
      {
        serviceIds: sameGroup,
        group,
        locationId,
        date: pending.date,
        slot: pending.slot,
        notes: pending.notes,
      },
      "",
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogState, signedIn]);

  if (catalogState.status === "loading") {
    return (
      <CenterState>
        <LogoSpinner label="Carregando..." />
      </CenterState>
    );
  }
  if (catalogState.status === "not_found") return <StoreUnavailable />;
  if (catalogState.status === "error") {
    return (
      <CenterState>
        <p>Não foi possível carregar esta loja.</p>
      </CenterState>
    );
  }

  const { store } = catalogState.data;
  const themeVars = getStoreThemeVars(
    store.theme_primary_color,
    store.theme_secondary_color,
  ) as React.CSSProperties;

  if (created) {
    return (
      <div style={themeVars}>
        <PageContent>
          <Section>
            <Card>
              <SuccessTitle>
                {selectedGroup === "estimate"
                  ? "Pedido de orçamento enviado!"
                  : "Agendamento solicitado!"}
              </SuccessTitle>
              <p>
                {selectedGroup === "estimate"
                  ? `${store.name} vai avaliar seu pedido e te informar um prazo estimado por e-mail.`
                  : `${store.name} precisa confirmar o horário. Você receberá a confirmação por e-mail.`}
              </p>
              <p>
                <strong>Não é possível cancelar por aqui.</strong> Caso precise cancelar ou alterar,
                fale diretamente com {store.name}.
              </p>
              <ContactLinks>
                {store.whatsapp && (
                  <ContactLink
                    href={formatWhatsappHref(store.whatsapp)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle size={16} /> WhatsApp
                  </ContactLink>
                )}
                {store.instagram && (
                  <ContactLink
                    href={instagramHref(store.instagram)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Instagram size={16} /> Instagram
                  </ContactLink>
                )}
              </ContactLinks>
              <div style={{ marginTop: 20 }}>
                <SecondaryLinkButton to={`/${slug}`}>Voltar para a loja</SecondaryLinkButton>
              </div>
            </Card>
          </Section>
        </PageContent>
      </div>
    );
  }

  const schedulableServices = services.filter((s) => groupOf(s) === "schedulable");
  const estimateServices = services.filter((s) => groupOf(s) === "estimate");

  return (
    <div style={themeVars}>
      <PageContent>
        <Section>
          <BackLink to={`/${slug}`}>← Voltar para {store.name}</BackLink>
          <SectionTitle>Agendar serviço</SectionTitle>

          <NoticeBox>
            <Info size={18} />
            <span>
              Este agendamento depende da aprovação de {store.name}. Recomendamos agendar com
              antecedência.
            </span>
          </NoticeBox>

          {services.length === 0 ? (
            <Card>
              <p>Esta loja não tem serviços disponíveis para agendamento no momento.</p>
            </Card>
          ) : (
            <form onSubmit={submit} noValidate>
              {locations.length > 1 && (
                <FieldGroup>
                  <FieldLabel>Localização</FieldLabel>
                  {locations.map((location) => (
                    <ServiceRow key={location.id} selected={effectiveLocationId === location.id}>
                      <span>{location.name}</span>
                      <input
                        type="radio"
                        name="location"
                        checked={effectiveLocationId === location.id}
                        onChange={() => setSelectedLocationId(location.id)}
                      />
                    </ServiceRow>
                  ))}
                </FieldGroup>
              )}

              {schedulableServices.length > 0 && (
                <FieldGroup>
                  <FieldLabel>Serviços com horário marcado</FieldLabel>
                  {schedulableServices.map((service) => (
                    <ServiceCheckbox
                      key={service.id}
                      service={service}
                      selected={selectedServiceIds.includes(service.id)}
                      disabled={selectedGroup === "estimate"}
                      onToggle={() => toggleService(service)}
                    />
                  ))}
                </FieldGroup>
              )}

              {estimateServices.length > 0 && (
                <FieldGroup>
                  <FieldLabel>Serviços sob consulta (pedido de orçamento)</FieldLabel>
                  {estimateServices.map((service) => (
                    <ServiceCheckbox
                      key={service.id}
                      service={service}
                      selected={selectedServiceIds.includes(service.id)}
                      disabled={selectedGroup === "schedulable"}
                      onToggle={() => toggleService(service)}
                    />
                  ))}
                </FieldGroup>
              )}

              {selectedGroup === "schedulable" && (
                <FieldGroup>
                  <FieldLabel>Data</FieldLabel>
                  <ChipRow>
                    {NEXT_DAYS.map((date) => {
                      const dateParam = toDateParam(date);
                      return (
                        <Chip
                          key={dateParam}
                          type="button"
                          selected={dateParam === selectedDate}
                          onClick={() => {
                            setSelectedDate(dateParam);
                            setSelectedSlot(null);
                          }}
                        >
                          {dateChipLabel(date)}
                        </Chip>
                      );
                    })}
                  </ChipRow>

                  {selectedDate && (
                    <>
                      <FieldLabel>Horário</FieldLabel>
                      {availability.status === "loading" && <p>Carregando horários...</p>}
                      {availability.status === "success" &&
                        availability.data.mode === "slots" &&
                        (availability.data.slots.length > 0 ? (
                          <ChipRow>
                            {availability.data.slots.map((slot) => (
                              <Chip
                                key={slot}
                                type="button"
                                selected={slot === selectedSlot}
                                onClick={() => setSelectedSlot(slot)}
                              >
                                {slot}
                              </Chip>
                            ))}
                          </ChipRow>
                        ) : (
                          <p>Nenhum horário livre nesse dia. Tente outra data.</p>
                        ))}
                      {availability.status === "error" && (
                        <FieldError>{availability.message}</FieldError>
                      )}
                    </>
                  )}
                </FieldGroup>
              )}

              {selectedGroup && (
                <FieldGroup>
                  <FieldLabel htmlFor="customer_notes">Observações (opcional)</FieldLabel>
                  <Textarea
                    id="customer_notes"
                    value={customerNotes}
                    onChange={(e) => setCustomerNotes(e.target.value)}
                    maxLength={500}
                  />
                </FieldGroup>
              )}

              {selectedGroup && status !== "signedIn" && status !== "loading" && (
                <NoticeBox>
                  <Info size={18} />
                  <span>
                    Para enviar, você entra na sua conta Maaxis ou cria uma grátis, leva 1 minuto.
                    Depois volta para esta tela com tudo já preenchido e o pedido é enviado.
                  </span>
                </NoticeBox>
              )}

              {selectedGroup && signedIn && !hasAccountPhone && (
                <Card>
                  <FieldGroup>
                    <FieldLabel htmlFor="contact_phone">Seu WhatsApp *</FieldLabel>
                    <Input
                      id="contact_phone"
                      inputMode="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="(62) 9 9999-9999"
                    />
                    <small>
                      {store.name} usa esse número para falar com você sobre o agendamento.
                    </small>
                    {phoneError && <FieldError>{phoneError}</FieldError>}
                  </FieldGroup>
                </Card>
              )}

              {signedIn && user && (
                <NoticeBox>
                  <Info size={18} />
                  <span>
                    Agendando como {user.name || user.email}.{" "}
                    <a
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        void logout();
                      }}
                    >
                      Não é você?
                    </a>
                  </span>
                </NoticeBox>
              )}

              <NoticeBox>
                <AlertTriangle size={18} />
                <span>
                  Não é possível cancelar por aqui. Caso precise cancelar, fale diretamente com{" "}
                  {store.name} (WhatsApp/Instagram no topo da página da loja).
                </span>
              </NoticeBox>

              {globalError && <FieldError>{globalError}</FieldError>}

              <Button
                type="submit"
                size="lg"
                block
                disabled={!canSubmit || status === "loading" || createAppointmentMutation.isPending}
              >
                {createAppointmentMutation.isPending
                  ? "Enviando..."
                  : !signedIn
                    ? "Entrar para enviar"
                    : selectedGroup === "estimate"
                      ? "Enviar pedido de orçamento"
                      : "Solicitar agendamento"}
              </Button>
              {!signedIn && status !== "loading" && (
                <Button
                  type="button"
                  size="lg"
                  block
                  variant="secondary"
                  disabled={!canSubmit}
                  onClick={() => goToLogin("signup")}
                  style={{ marginTop: 8 }}
                >
                  Criar conta grátis
                </Button>
              )}
            </form>
          )}
        </Section>
      </PageContent>
    </div>
  );
}

function ServiceCheckbox({
  service,
  selected,
  disabled,
  onToggle,
}: {
  service: Product;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <ServiceRow selected={selected} disabled={disabled && !selected}>
      <span>
        {service.name}
        {service.duration_minutes ? ` · ${service.duration_minutes} min` : ""}
      </span>
      <input
        type="checkbox"
        checked={selected}
        disabled={disabled && !selected}
        onChange={onToggle}
      />
    </ServiceRow>
  );
}
