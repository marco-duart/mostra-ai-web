import type { PropsWithChildren, ReactNode } from "react";
import { styled } from "@/theme/stitches.config";
import { ProducerBrandLogo } from "@/components/producer/ProducerBrandLogo";

// Cartão claro das telas de entrada e de primeiro acesso (o mesmo visual do antigo login do painel).

export const AuthWrap = styled("main", {
  minHeight: "100dvh",
  display: "grid",
  placeItems: "center",
  padding: "$4",
  background:
    "radial-gradient(900px 360px at 8% -4%, rgba(64,63,185,0.24), transparent), radial-gradient(1000px 420px at 100% 0%, rgba(239,62,65,0.15), transparent), #FBFAF5",
});

const Card = styled("section", {
  width: "100%",
  maxWidth: 520,
  borderRadius: "$xl",
  border: "1px solid #E6E4DC",
  backgroundColor: "#FFFFFF",
  padding: "$6",
  boxShadow: "0 14px 38px rgba(43,37,28,0.08)",
});

const Hero = styled("div", {
  display: "grid",
  placeItems: "center",
  gap: "$2",
  marginBottom: "$5",
});

const Step = styled("small", {
  fontSize: "$xs",
  fontWeight: "$semibold",
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: "#403FB9",
});

const Title = styled("h1", {
  margin: 0,
  fontSize: "$2xl",
  color: "#1A1A1A",
  textAlign: "center",
});

const Subtitle = styled("p", {
  margin: "0",
  color: "#6B6B6B",
  fontSize: "$sm",
  textAlign: "center",
});

export const AuthBody = styled("div", {
  display: "grid",
  gap: "$4",
});

export const AuthForm = styled("form", {
  display: "grid",
  gap: "$4",
});

export const AuthFieldGroup = styled("div", {
  display: "grid",
  gap: "$2",
});

export const AuthLabel = styled("label", {
  color: "#1A1A1A",
  fontSize: "$sm",
  fontWeight: "$semibold",
});

export const AuthHint = styled("small", {
  color: "#6B6B6B",
  fontSize: "$xs",
});

export const AuthInput = styled("input", {
  width: "100%",
  boxSizing: "border-box",
  borderRadius: "$md",
  border: "1px solid #E6E4DC",
  color: "#1A1A1A",
  backgroundColor: "#FFFFFF",
  padding: "$3 $4",
  fontSize: "$md",
  outline: "none",
  "&:focus": {
    borderColor: "#403FB9",
    boxShadow: "0 0 0 3px rgba(64,63,185,0.15)",
  },
});

export const AuthSelect = styled("select", {
  width: "100%",
  boxSizing: "border-box",
  borderRadius: "$md",
  border: "1px solid #E6E4DC",
  color: "#1A1A1A",
  backgroundColor: "#FFFFFF",
  padding: "$3 $4",
  fontSize: "$md",
  outline: "none",
  "&:focus": {
    borderColor: "#403FB9",
    boxShadow: "0 0 0 3px rgba(64,63,185,0.15)",
  },
});

export const OptionGrid = styled("div", {
  display: "grid",
  gap: "$2",
});

export const OptionButton = styled("button", {
  all: "unset",
  cursor: "pointer",
  boxSizing: "border-box",
  width: "100%",
  padding: "$3 $4",
  borderRadius: "$md",
  border: "1px solid #E6E4DC",
  backgroundColor: "#FFFFFF",
  color: "#1A1A1A",
  display: "flex",
  flexDirection: "column",
  gap: 2,
  transition: "background-color 140ms ease, border-color 140ms ease",
  "&:focus-visible": {
    outline: "none",
    borderColor: "#403FB9",
    boxShadow: "0 0 0 3px rgba(64,63,185,0.15)",
  },
  variants: {
    selected: {
      true: {
        borderColor: "#403FB9",
        backgroundColor: "rgba(64,63,185,0.08)",
      },
    },
  },
});

export const OptionLabel = styled("strong", {
  fontSize: "$sm",
  color: "#1A1A1A",
});

export const OptionHint = styled("span", {
  fontSize: "$xs",
  color: "#6B6B6B",
});

export const AuthActions = styled("div", {
  display: "grid",
  gap: "$2",
});

export const AuthButton = styled("button", {
  all: "unset",
  boxSizing: "border-box",
  width: "100%",
  borderRadius: "$md",
  textAlign: "center",
  padding: "$3 $4",
  fontSize: "$md",
  fontWeight: "$semibold",
  cursor: "pointer",
  transition: "transform 120ms ease, opacity 120ms ease",
  "&:active:not(:disabled)": { transform: "scale(0.98)" },
  "&:disabled": { opacity: 0.55, cursor: "not-allowed" },
  "&:focus-visible": { boxShadow: "0 0 0 3px rgba(64,63,185,0.25)" },
  variants: {
    variant: {
      primary: {
        backgroundColor: "#403FB9",
        color: "#FFFFFF",
      },
      secondary: {
        backgroundColor: "#FFFFFF",
        color: "#1A1A1A",
        border: "1px solid #E6E4DC",
      },
      ghost: {
        backgroundColor: "transparent",
        color: "#6B6B6B",
      },
    },
  },
  defaultVariants: {
    variant: "primary",
  },
});

export const AuthLinkButton = styled("a", {
  display: "block",
  boxSizing: "border-box",
  width: "100%",
  borderRadius: "$md",
  textAlign: "center",
  padding: "$3 $4",
  fontSize: "$md",
  fontWeight: "$semibold",
  textDecoration: "none",
  backgroundColor: "#FFFFFF",
  color: "#1A1A1A",
  border: "1px solid #E6E4DC",
});

export const AuthNote = styled("small", {
  color: "#6B6B6B",
  fontSize: "$xs",
  textAlign: "center",
});

type AuthCardProps = PropsWithChildren<{
  title: string;
  subtitle?: ReactNode;
  step?: string;
}>;

export function AuthCard({ title, subtitle, step, children }: AuthCardProps) {
  return (
    <AuthWrap>
      <Card>
        <Hero>
          <ProducerBrandLogo size={132} variant="circle" frame="none" />
          {step ? <Step>{step}</Step> : null}
          <Title>{title}</Title>
          {subtitle ? <Subtitle>{subtitle}</Subtitle> : null}
        </Hero>
        {children}
      </Card>
    </AuthWrap>
  );
}
