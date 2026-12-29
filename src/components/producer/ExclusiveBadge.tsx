import { Sparkles } from "lucide-react";
import { styled } from "@/theme/stitches.config";

const Badge = styled("span", {
  display: "inline-flex",
  alignItems: "center",
  gap: "$1",
  borderRadius: "$pill",
  padding: "2px $2",
  fontSize: "$xs",
  fontWeight: "$semibold",
  whiteSpace: "nowrap",
  color: "$warning",
  border: "1px solid rgba(245,158,11,0.4)",
  backgroundColor: "rgba(245,158,11,0.12)",
});

/** Selo das funções que o plano gratuito não tem. */
export function ExclusiveBadge() {
  return (
    <Badge title="Exclusivo do Suporte Axis">
      <Sparkles size={12} aria-hidden />
      Exclusivo
    </Badge>
  );
}
