import { useEffect } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CustomerAccountCard } from "@/components/account/CustomerAccountCard";
import { PageContent } from "@/components/layout/PageContent";
import { Button } from "@/components/ui/Button";
import { Card, Section, SectionTitle } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import {
  CLIENT_STATUS_LABEL,
  cancelErrorMessage,
  splitAppointments,
  whenLabel,
} from "@/lib/booking-logic";
import { apiErrorCode } from "@/lib/errors";
import { agendaService, type MyAppointment } from "@/services/agenda.service";

const KEY = ["client", "appointments"];

function Item({ appointment }: { appointment: MyAppointment }) {
  const qc = useQueryClient();
  const cancel = useMutation({
    mutationFn: () => agendaService.cancelMine(appointment.id),
    onSuccess: () => toast.success("Agendamento cancelado. A loja foi avisada."),
    onError: (err) => toast.error(cancelErrorMessage(apiErrorCode(err) ?? undefined)),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });

  return (
    <Card>
      <p>
        <strong>{appointment.store.name}</strong> · {CLIENT_STATUS_LABEL[appointment.status]}
      </p>
      <p>{appointment.items.map((item) => item.product_name_snapshot).join(", ")}</p>
      <p>
        {appointment.starts_at
          ? whenLabel(appointment.starts_at, appointment.ends_at)
          : "Pedido de orçamento"}
      </p>
      {appointment.producer_notes ? <p>Recado da loja: {appointment.producer_notes}</p> : null}
      {appointment.can_cancel ? (
        <Button
          variant="secondary"
          disabled={cancel.isPending}
          onClick={() => {
            if (window.confirm("Cancelar este agendamento? A loja será avisada.")) cancel.mutate();
          }}
        >
          {cancel.isPending ? "Cancelando..." : "Cancelar agendamento"}
        </Button>
      ) : null}
      <p>
        <Link to={`/${appointment.store.slug}`}>Ver a loja</Link>
      </p>
    </Card>
  );
}

export function MyAppointmentsPage() {
  const { status, login } = useAuth();
  const signedIn = status === "signedIn";
  const query = useQuery({
    queryKey: KEY,
    queryFn: () => agendaService.myAppointments(),
    enabled: signedIn,
  });
  useEffect(() => {
    document.title = "Meus agendamentos — MostraAi";
  }, []);

  const { upcoming, history } = splitAppointments(query.data ?? []);

  return (
    <PageContent>
      <Section>
        <SectionTitle>Meus agendamentos</SectionTitle>
        {!signedIn ? (
          <Card>
            <p>Entre na sua conta para ver os seus agendamentos.</p>
            <Button
              disabled={status === "loading"}
              onClick={() => void login("/meus-agendamentos")}
            >
              Entrar
            </Button>
          </Card>
        ) : query.isPending ? (
          <p>Carregando...</p>
        ) : query.isError ? (
          <Card>
            <p role="alert">Não foi possível carregar os agendamentos.</p>
            <Button variant="secondary" onClick={() => void query.refetch()}>
              Tentar de novo
            </Button>
          </Card>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {upcoming.length === 0 ? <p>Nenhum agendamento marcado.</p> : null}
            {upcoming.map((appointment) => (
              <Item key={appointment.id} appointment={appointment} />
            ))}
            {history.length > 0 ? <h3>Histórico</h3> : null}
            {history.map((appointment) => (
              <Item key={appointment.id} appointment={appointment} />
            ))}
          </div>
        )}
      </Section>
      {signedIn ? (
        <Section>
          <CustomerAccountCard />
        </Section>
      ) : null}
    </PageContent>
  );
}
