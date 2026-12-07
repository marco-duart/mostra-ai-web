import { useState } from "react";
import toast from "react-hot-toast";
import { Ban, WifiOff } from "lucide-react";
import {
  AuthActions,
  AuthBody,
  AuthButton,
  AuthCard,
  AuthLinkButton,
  AuthNote,
  OptionButton,
  OptionGrid,
  OptionHint,
  OptionLabel,
} from "@/components/auth/AuthCard";
import { CreateBusinessForm } from "@/components/producer/gate/OnboardingScreens";
import { wasSignedOut, clearSignedOut } from "@/auth/signed-out-flag";
import { sessionStore } from "@/auth/storage";
import { useAuth } from "@/contexts/AuthContext";
import { apiErrorMessage } from "@/lib/errors";
import { organizationService } from "@/services/organization.service";
import { selectOrganization } from "@/auth/session";

const SUPPORT_WHATSAPP_HREF = "https://wa.me/5562994069668";

/** Entrada única: "Entrar" ou "Criar conta grátis". Sem formulário nem senha aqui. */
export function EntryScreen({ returnTo = "/producer" }: { returnTo?: string }) {
  const { login, signup } = useAuth();
  const left = wasSignedOut(sessionStore());

  const go = (action: (to: string) => Promise<void>) => {
    clearSignedOut(sessionStore());
    void action(returnTo);
  };

  return (
    <AuthCard
      title={left ? "Você saiu" : "Seu catálogo no bolso do cliente"}
      subtitle={
        left
          ? "Até a próxima!"
          : "Cadastre produtos, gere QR Code e receba pedidos no WhatsApp sem complicação."
      }
    >
      <AuthBody>
        <AuthActions>
          <AuthButton onClick={() => go(login)}>Entrar</AuthButton>
          <AuthButton variant="secondary" onClick={() => go(signup)}>
            Criar conta grátis
          </AuthButton>
        </AuthActions>
        <AuthNote>
          Uma conta só para todos os sistemas da Maaxis. Se você já usa o Dita, o Profyla ou o
          Rasttro, é a mesma.
        </AuthNote>
      </AuthBody>
    </AuthCard>
  );
}

/** Conta desativada ou login fora do ar. */
export function SessionProblemScreen({ kind }: { kind: "disabled" | "unavailable" }) {
  const { logout, retry } = useAuth();

  if (kind === "disabled") {
    return (
      <AuthCard
        title="Conta desativada"
        subtitle="Esta conta não pode entrar. Se você acha que é um engano, fale com o suporte da Maaxis."
      >
        <AuthActions>
          <AuthLinkButton href={SUPPORT_WHATSAPP_HREF} target="_blank" rel="noreferrer">
            Falar com a Maaxis
          </AuthLinkButton>
          <AuthButton variant="ghost" onClick={() => void logout()}>
            <Ban size={14} style={{ verticalAlign: "-2px" }} /> Sair
          </AuthButton>
        </AuthActions>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Não foi possível entrar"
      subtitle="Não conseguimos falar com a sua conta Maaxis agora. Verifique a internet e tente de novo em instantes."
    >
      <AuthActions>
        <AuthButton onClick={() => void retry()}>
          <WifiOff size={14} style={{ verticalAlign: "-2px" }} /> Tentar de novo
        </AuthButton>
      </AuthActions>
    </AuthCard>
  );
}

/** Quem só atua como parceiro (garçom, cozinha) não tem o painel do lojista. */
export function PartnerOnlyScreen() {
  const { logout } = useAuth();
  const [creating, setCreating] = useState(false);

  if (creating) {
    return <CreateBusinessForm onBack={() => setCreating(false)} />;
  }
  return (
    <AuthCard
      title="Este painel é do lojista"
      subtitle="Você faz parte da equipe de um negócio. Para atender as mesas, use o app MostraAi Parceiro. Se você também tem um negócio, cadastre-o aqui."
    >
      <AuthActions>
        <AuthButton onClick={() => setCreating(true)}>Cadastrar o meu negócio</AuthButton>
        <AuthButton variant="ghost" onClick={() => void logout()}>
          Sair
        </AuthButton>
      </AuthActions>
    </AuthCard>
  );
}

/** Mais de uma empresa e nenhuma escolhida: a pessoa escolhe com qual vai trabalhar. */
export function ChooseOrgScreen() {
  const { organizations, pendingActivation, selectOrg, logout, refresh } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);

  const activate = async (orgId: string) => {
    setBusy(orgId);
    try {
      await organizationService.activate(orgId);
      selectOrganization(orgId);
      await refresh();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AuthCard
      title="Qual negócio você quer abrir?"
      subtitle="Você pode trocar a qualquer momento, no topo do painel."
    >
      <AuthBody>
        <OptionGrid>
          {organizations.map((item) => (
            <OptionButton
              key={item.organization.id}
              type="button"
              onClick={() => selectOrg(item.organization.id)}
            >
              <OptionLabel>{item.organization.name}</OptionLabel>
              <OptionHint>
                {item.organization.status === "ACTIVE" ? "Abrir o painel" : "Conta suspensa"}
              </OptionHint>
            </OptionButton>
          ))}
          {pendingActivation.map((item) => (
            <OptionButton
              key={item.organization.id}
              type="button"
              disabled={busy !== null}
              onClick={() => void activate(item.organization.id)}
            >
              <OptionLabel>{item.organization.name}</OptionLabel>
              <OptionHint>
                {busy === item.organization.id
                  ? "Ativando..."
                  : "Ativar o MostraAi para este negócio"}
              </OptionHint>
            </OptionButton>
          ))}
        </OptionGrid>
        <AuthButton variant="ghost" onClick={() => void logout()}>
          Sair
        </AuthButton>
      </AuthBody>
    </AuthCard>
  );
}

/** Empresa suspensa ou MostraAi desativado nela. */
export function OrgProblemScreen({
  kind,
  orgId,
}: {
  kind: "suspended" | "app-inactive";
  orgId: string;
}) {
  const { currentOrg, organizations, selectOrg, logout, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const name = currentOrg?.organization.name ?? "seu negócio";

  const activate = async () => {
    setBusy(true);
    try {
      await organizationService.activate(orgId);
      selectOrganization(orgId);
      await refresh();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title={kind === "suspended" ? "Conta suspensa" : "MostraAi desativado"}
      subtitle={
        kind === "suspended"
          ? `A conta de ${name} está suspensa. Fale com a M.A. Axis para resolver.`
          : `O MostraAi não está ativo para ${name}. Você pode ativar de novo agora.`
      }
    >
      <AuthActions>
        {kind === "suspended" ? (
          <AuthLinkButton href={SUPPORT_WHATSAPP_HREF} target="_blank" rel="noreferrer">
            Falar com a M.A. Axis
          </AuthLinkButton>
        ) : (
          <AuthButton disabled={busy} onClick={() => void activate()}>
            {busy ? "Ativando..." : `Ativar o MostraAi para ${name}`}
          </AuthButton>
        )}
        {organizations.length > 1 ? (
          <AuthButton variant="secondary" onClick={() => selectOrg(null)}>
            Trocar de negócio
          </AuthButton>
        ) : null}
        <AuthButton variant="ghost" onClick={() => void logout()}>
          Sair
        </AuthButton>
      </AuthActions>
    </AuthCard>
  );
}
