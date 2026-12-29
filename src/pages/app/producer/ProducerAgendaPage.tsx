import { useState } from "react";
import { AppointmentsBoard } from "@/components/producer/agenda/AppointmentsBoard";
import { HoursEditor } from "@/components/producer/agenda/HoursEditor";
import { Chip, Row, Select } from "@/components/producer/agenda/ui";
import { ProducerShell } from "@/components/producer/ProducerShell";
import {
  ProducerCard,
  ProducerMuted,
  ProducerPageHero,
  ProducerStack,
} from "@/components/producer/ProducerUI";
import { useProducerLocationsQuery } from "@/hooks/useProducerLocations";
import { useProducerStoreQuery } from "@/hooks/useProducerStore";

function Hours() {
  const query = useProducerLocationsQuery();
  const locations = query.data ?? [];
  const [selected, setSelected] = useState("");
  const locationId = selected || locations[0]?.id;

  if (!locationId) {
    return (
      <ProducerCard>
        <ProducerMuted>
          {query.isPending
            ? "Carregando..."
            : "Cadastre um local (aba Locais) antes de definir os horários."}
        </ProducerMuted>
      </ProducerCard>
    );
  }
  return (
    <>
      {locations.length > 1 ? (
        <ProducerCard>
          <label>
            <ProducerMuted>Horários de qual local?</ProducerMuted>
            <Select value={locationId} onChange={(e) => setSelected(e.target.value)}>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </Select>
          </label>
        </ProducerCard>
      ) : null}
      <HoursEditor locationId={locationId} />
    </>
  );
}

export function ProducerAgendaPage() {
  const storeQuery = useProducerStoreQuery();
  const offeringType = storeQuery.data?.offeringType;
  const offersServices = offeringType === "SERVICE" || offeringType === "BOTH";
  const [tab, setTab] = useState<"agenda" | "hours">("agenda");

  return (
    <ProducerShell>
      <ProducerStack>
        <ProducerCard>
          <ProducerPageHero
            stepLabel="Operação"
            title="Agenda"
            subtitle="Responda pedidos, veja o dia e diga quando você atende."
          />
        </ProducerCard>

        {!offersServices && !storeQuery.isPending ? (
          <ProducerCard>
            <ProducerMuted>
              A Agenda fica disponível quando sua loja oferece Serviços (ou Produtos e Serviços).
              Você pode mudar isso na aba Loja, em &quot;O que você oferece&quot;.
            </ProducerMuted>
          </ProducerCard>
        ) : (
          <>
            <Row role="tablist">
              <Chip
                role="tab"
                aria-selected={tab === "agenda"}
                selected={tab === "agenda"}
                onClick={() => setTab("agenda")}
              >
                Agendamentos
              </Chip>
              <Chip
                role="tab"
                aria-selected={tab === "hours"}
                selected={tab === "hours"}
                onClick={() => setTab("hours")}
              >
                Meus horários
              </Chip>
            </Row>
            {tab === "agenda" ? <AppointmentsBoard /> : <Hours />}
          </>
        )}
      </ProducerStack>
    </ProducerShell>
  );
}
