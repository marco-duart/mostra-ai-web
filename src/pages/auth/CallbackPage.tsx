import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthActions, AuthButton, AuthCard } from "@/components/auth/AuthCard";
import { LogoSpinner } from "@/components/ui/LogoSpinner";
import { createCallbackRunner } from "@/auth/callback";
import { maaxisAuth } from "@/auth/maaxis";
import { startSession } from "@/auth/session";

const finishLogin = createCallbackRunner({
  completeLogin: () => maaxisAuth.completeLogin(),
  startSession,
});

/** `/auth/callback`: a volta da tela de entrada da conta Maaxis. */
export function CallbackPage() {
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    finishLogin().then(
      (returnTo) => {
        if (alive) navigate(returnTo, { replace: true });
      },
      () => {
        if (alive) setFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [navigate]);

  if (!failed) {
    return (
      <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
        <LogoSpinner label="Entrando..." />
      </main>
    );
  }

  return (
    <AuthCard
      title="Não deu para entrar"
      subtitle="A entrada foi cancelada ou o link venceu. Tente de novo."
    >
      <AuthActions>
        <AuthButton onClick={() => void maaxisAuth.login("/producer")}>Entrar de novo</AuthButton>
        <AuthButton variant="ghost" onClick={() => navigate("/", { replace: true })}>
          Voltar para o início
        </AuthButton>
      </AuthActions>
    </AuthCard>
  );
}
