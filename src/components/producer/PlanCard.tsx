import { ExclusiveBadge } from "@/components/producer/ExclusiveBadge";
import {
  ProducerCard,
  ProducerMuted,
  ProducerPill,
  ProducerSectionTitle,
} from "@/components/producer/ProducerUI";
import { useAuth } from "@/contexts/AuthContext";
import { planItems, planLimitCta, planSummary } from "@/lib/plan";

/** Plano da empresa ("Gratuito" ou "Suporte Axis até ...") e o que está liberado. Tudo vem da conta Maaxis. */
export function PlanCard() {
  const { currentOrg, portalUrl } = useAuth();
  const entitlement = currentOrg?.entitlement ?? null;
  const summary = planSummary(entitlement);
  const items = planItems(entitlement);
  const cta = planLimitCta(
    entitlement,
    { feature: null, limit: null, current: null },
    currentOrg?.organization.name ?? "minha empresa",
  );

  return (
    <ProducerCard>
      <ProducerSectionTitle>Seu plano</ProducerSectionTitle>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <ProducerPill>{summary.label}</ProducerPill>
        {!summary.premium ? (
          <a
            href={cta.href}
            target="_blank"
            rel="noreferrer"
            style={{ textDecoration: "underline" }}
          >
            Conhecer o Suporte Axis
          </a>
        ) : null}
        {portalUrl ? (
          <a
            href={portalUrl}
            target="_blank"
            rel="noreferrer"
            style={{ textDecoration: "underline" }}
          >
            Ver na minha conta Maaxis
          </a>
        ) : null}
      </div>
      {items.length > 0 ? (
        <div
          style={{
            display: "grid",
            gap: 8,
            marginTop: 16,
            gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
          }}
        >
          {items.map((item) => (
            <div
              key={item.key}
              style={{
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 12,
                padding: 12,
                backgroundColor: "#212125",
                display: "grid",
                gap: 4,
                justifyItems: "start",
              }}
            >
              <ProducerMuted>{item.label}</ProducerMuted>
              <strong style={{ opacity: item.enabled ? 1 : 0.7 }}>{item.value}</strong>
              {item.exclusive ? <ExclusiveBadge /> : null}
            </div>
          ))}
        </div>
      ) : (
        <ProducerMuted style={{ marginTop: 12 }}>
          Os detalhes do plano aparecem aqui assim que a sua conta Maaxis responder.
        </ProducerMuted>
      )}
    </ProducerCard>
  );
}
