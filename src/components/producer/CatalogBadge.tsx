import { styled } from "@/theme/stitches.config";

/** Etiqueta pequena da lista do catálogo (estoque, esgotado até, pausado...). */
export const CatalogBadge = styled("span", {
  display: "inline-flex",
  alignItems: "center",
  borderRadius: "$pill",
  padding: "$1 $3",
  fontSize: "$xs",
  border: "1px solid $border",
  color: "$textMuted",
  backgroundColor: "$surfaceAlt",
  variants: {
    tone: {
      ok: {
        color: "$success",
        borderColor: "rgba(34,197,94,0.35)",
        backgroundColor: "rgba(34,197,94,0.1)",
      },
      warn: {
        color: "$warning",
        borderColor: "rgba(245,158,11,0.4)",
        backgroundColor: "rgba(245,158,11,0.12)",
      },
      danger: {
        color: "$danger",
        borderColor: "rgba(239,68,68,0.45)",
        backgroundColor: "rgba(239,68,68,0.12)",
        fontWeight: "$semibold",
      },
      muted: {},
    },
  },
  defaultVariants: { tone: "muted" },
});
