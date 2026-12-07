import { Navigate } from "react-router-dom";
import { EntryScreen } from "@/components/producer/gate/GateScreens";
import { useAuth } from "@/contexts/AuthContext";

/** `/entrar` (e o antigo `/producer/login`): "Entrar" ou "Criar conta grátis", sem formulário nem senha aqui. */
export function EntryPage() {
  const { status } = useAuth();
  if (status === "signedIn") return <Navigate to="/producer" replace />;
  return <EntryScreen returnTo="/producer" />;
}
