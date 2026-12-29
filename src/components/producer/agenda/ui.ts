import { styled } from "@/theme/stitches.config";

export const Row = styled("div", {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "$2",
});

export const Stack = styled("div", { display: "grid", gap: "$3", minWidth: 0 });

export const Chip = styled("button", {
  all: "unset",
  boxSizing: "border-box",
  cursor: "pointer",
  minHeight: 40,
  padding: "0 $4",
  display: "inline-flex",
  alignItems: "center",
  borderRadius: "$pill",
  border: "1px solid $border",
  backgroundColor: "$surfaceAlt",
  fontSize: "$sm",
  color: "$text",
  "&:focus-visible": { boxShadow: "0 0 0 2px $colors$primaryBorder" },
  "&:disabled": { opacity: 0.4, cursor: "not-allowed" },
  variants: {
    selected: {
      true: {
        backgroundColor: "$primary",
        borderColor: "$primary",
        color: "$primaryContrast",
      },
    },
  },
});

export const Box = styled("article", {
  border: "1px solid $border",
  borderRadius: "$md",
  backgroundColor: "$surfaceAlt",
  padding: "$3",
  display: "grid",
  gap: "$2",
  minWidth: 0,
  overflowWrap: "anywhere",
});

export const Select = styled("select", {
  boxSizing: "border-box",
  width: "100%",
  minHeight: 44,
  padding: "0 $3",
  borderRadius: "$md",
  border: "1px solid $border",
  backgroundColor: "$surfaceAlt",
  color: "$text",
  fontSize: "$md",
});

/** Campo nativo de hora/data: teclado certo no celular. */
export const PickerInput = styled("input", {
  boxSizing: "border-box",
  minHeight: 44,
  minWidth: 0,
  padding: "0 $3",
  borderRadius: "$md",
  border: "1px solid $border",
  backgroundColor: "$surfaceAlt",
  color: "$text",
  fontSize: "$md",
  colorScheme: "dark",
});

export const ErrorText = styled("p", { margin: 0, color: "$danger", fontSize: "$sm" });
