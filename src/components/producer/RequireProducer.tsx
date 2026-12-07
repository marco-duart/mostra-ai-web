import { useLocation, Outlet } from "react-router-dom";
import { LogoSpinner } from "@/components/ui/LogoSpinner";
import {
  ActivateScreen,
  CreateBusinessScreen,
  SetupWizardScreen,
} from "@/components/producer/gate/OnboardingScreens";
import {
  ChooseOrgScreen,
  EntryScreen,
  OrgProblemScreen,
  PartnerOnlyScreen,
  SessionProblemScreen,
} from "@/components/producer/gate/GateScreens";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Porta do painel do lojista: exige login (Maaxis) e uma empresa em uso. Sem isso, mostra a tela certa
 * (entrar, cadastrar o negócio, ativar o MostraAi, escolher a empresa, assistente "O que você vende?").
 */
export function RequireProducer() {
  const { flow } = useAuth();
  const location = useLocation();

  switch (flow.step) {
    case "wait":
      return (
        <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
          <LogoSpinner label="Carregando acesso..." />
        </main>
      );
    case "login":
    case "signed-out-page":
      return <EntryScreen returnTo={`${location.pathname}${location.search}`} />;
    case "disabled":
    case "unavailable":
      return <SessionProblemScreen kind={flow.step} />;
    case "create-business":
      return <CreateBusinessScreen />;
    case "activate":
      return <ActivateScreen />;
    case "partner-only":
      return <PartnerOnlyScreen />;
    case "choose-org":
      return <ChooseOrgScreen />;
    case "suspended":
    case "app-inactive":
      return <OrgProblemScreen kind={flow.step} orgId={flow.orgId ?? ""} />;
    case "setup":
      return <SetupWizardScreen />;
    case "ready":
      return <Outlet />;
  }
}
