import { useLocation } from "react-router-dom";
import { LogIn, LogOut } from "lucide-react";
import { styled } from "@/theme/stitches.config";
import { useAuth } from "@/contexts/AuthContext";

const Pill = styled("div", {
  position: "absolute",
  top: "$3",
  right: "$3",
  zIndex: 5,
  display: "inline-flex",
  alignItems: "center",
  gap: "$2",
  padding: "$1 $2",
  borderRadius: "$pill",
  backgroundColor: "rgba(15,15,16,0.6)",
  border: "1px solid $border",
  backdropFilter: "blur(6px)",
  fontSize: "$xs",
  color: "$text",
});

const PillButton = styled("button", {
  all: "unset",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: "$1",
  padding: "$1 $2",
  borderRadius: "$pill",
  fontSize: "$xs",
  fontWeight: "$medium",
  "&:hover": { color: "$primary" },
  "&:focus-visible": { boxShadow: "0 0 0 2px $colors$primaryBorder" },
});

/** "Entrar" discreto no canto da vitrine. A vitrine funciona sem login; entrar só serve para agendar. */
export function AccountPill() {
  const { status, user, login, logout } = useAuth();
  const location = useLocation();

  if (status === "signedOut") {
    return (
      <Pill>
        <PillButton onClick={() => void login(`${location.pathname}${location.search}`)}>
          <LogIn size={12} /> Entrar
        </PillButton>
      </Pill>
    );
  }
  if (status === "signedIn" && user) {
    const firstName = user.name.split(" ")[0] || "Minha conta";
    return (
      <Pill>
        <span>{firstName}</span>
        <PillButton onClick={() => void logout()}>
          <LogOut size={12} /> Sair
        </PillButton>
      </Pill>
    );
  }
  return null;
}
