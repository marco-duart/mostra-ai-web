import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { maaxisEnv } from "@/config/env";
import { useAuth } from "@/contexts/AuthContext";
import { accountPageUrl } from "@/lib/account";

export function CustomerAccountCard() {
  const { portalUrl } = useAuth();

  return (
    <Card>
      <p>
        <strong>Sua conta</strong>
      </p>
      <p>Nome, WhatsApp, e-mail e senha.</p>
      {portalUrl ? (
        <a href={accountPageUrl(portalUrl, maaxisEnv.clientId())} target="_blank" rel="noreferrer">
          <Button variant="secondary" as="span">
            Minha conta
          </Button>
        </a>
      ) : null}
      <p>
        <Link to="/excluir-conta" style={{ textDecoration: "underline" }}>
          Excluir minha conta do MostraAi
        </Link>
      </p>
    </Card>
  );
}
