import { Lock } from "lucide-react";
import { ExclusiveBadge } from "@/components/producer/ExclusiveBadge";
import { styled } from "@/theme/stitches.config";
import { useAuth } from "@/contexts/AuthContext";
import { planLimitText, type PlanLimitInfo } from "@/lib/errors";
import { planLimitCta } from "@/lib/plan";

const Box = styled("div", {
  display: "flex",
  gap: "$3",
  alignItems: "flex-start",
  padding: "$4",
  borderRadius: "$md",
  backgroundColor: "rgba(245,158,11,0.12)",
  border: "1px solid rgba(245,158,11,0.35)",
  color: "$text",
  fontSize: "$sm",
});

const Body = styled("div", {
  display: "grid",
  gap: "$2",
  flex: 1,
});

const Title = styled("div", {
  display: "flex",
  alignItems: "center",
  gap: "$2",
  flexWrap: "wrap",
});

const Actions = styled("div", {
  display: "flex",
  gap: "$2",
  flexWrap: "wrap",
});

const CtaLink = styled("a", {
  display: "inline-flex",
  alignItems: "center",
  padding: "$2 $4",
  borderRadius: "$md",
  backgroundColor: "$primary",
  color: "$primaryContrast",
  fontWeight: "$semibold",
  fontSize: "$sm",
});

const Dismiss = styled("button", {
  all: "unset",
  cursor: "pointer",
  padding: "$2 $3",
  borderRadius: "$md",
  color: "$textMuted",
  fontSize: "$sm",
  "&:hover": { backgroundColor: "$surfaceAlt" },
});

/** Função bloqueada (não é um limite de quantidade, que o gratuito também tem). */
function isExclusiveFeature(limit: PlanLimitInfo): boolean {
  return limit.feature !== null && limit.limit === null;
}

/**
 * Aviso amigável quando o plano não deixa criar mais (`403 PLAN_LIMIT`): diz o que aconteceu, que o que já existe
 * continua funcionando e leva para falar com a M.A. Axis (contrato §9).
 */
export function PlanLimitNotice({
  limit,
  onDismiss,
}: {
  limit: PlanLimitInfo;
  onDismiss?: () => void;
}) {
  const { currentOrg } = useAuth();
  const cta = planLimitCta(
    currentOrg?.entitlement,
    limit,
    currentOrg?.organization.name ?? "minha empresa",
  );

  return (
    <Box role="status">
      <Lock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
      <Body>
        <Title>
          <strong>Disponível com o Suporte Axis</strong>
          {isExclusiveFeature(limit) ? <ExclusiveBadge /> : null}
        </Title>
        <span>{planLimitText(limit)} O que você já criou continua funcionando normalmente.</span>
        <Actions>
          <CtaLink href={cta.href} target="_blank" rel="noreferrer">
            {cta.label}
          </CtaLink>
          {onDismiss ? <Dismiss onClick={onDismiss}>Agora não</Dismiss> : null}
        </Actions>
      </Body>
    </Box>
  );
}
