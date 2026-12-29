import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { DeleteAccountForm } from "@/components/account/DeleteAccountForm";
import { PageContent } from "@/components/layout/PageContent";
import { Button } from "@/components/ui/Button";
import { Card, Section } from "@/components/ui/Card";
import { SITE } from "@/constants/site";
import { maaxisEnv } from "@/config/env";
import { forgetSession } from "@/auth/session";
import { useAuth } from "@/contexts/AuthContext";
import { deletedNotice } from "@/lib/account";
import { styled } from "@/theme/stitches.config";

const Hero = styled("header", {
  padding: "$8 $4 $4",
  textAlign: "center",
});

const Title = styled("h1", {
  margin: 0,
  fontSize: "$2xl",
  color: "$text",
});

const Subtitle = styled("p", {
  margin: "$3 auto 0",
  maxWidth: 640,
  color: "$textMuted",
  fontSize: "$md",
});

const Body = styled("div", {
  display: "grid",
  gap: "$3",
  color: "$text",
  lineHeight: 1.65,

  h2: {
    margin: "$5 0 $2",
    fontSize: "$lg",
    color: "$text",
  },

  p: {
    margin: 0,
    color: "$textMuted",
  },

  ul: {
    margin: "$2 0 0",
    paddingLeft: "$5",
    color: "$textMuted",
  },

  li: {
    marginBottom: "$2",
  },

  ol: {
    margin: "$2 0 0",
    paddingLeft: "$5",
    color: "$textMuted",
  },
});

const ActionLink = styled("a", {
  display: "inline-flex",
  alignItems: "center",
  gap: "$2",
  marginTop: "$2",
  padding: "$4",
  borderRadius: "$md",
  border: "1px solid $border",
  backgroundColor: "$surface",
  color: "$primary",
  fontWeight: 600,
  textDecoration: "none",
});

const LegalNote = styled("p", {
  marginTop: "$5",
  color: "$textSubtle",
  fontSize: "$sm",
});

/** A exclusão pelo próprio site: pede o login e, com a pessoa dentro, a confirmação. */
function DeleteHere() {
  const { status, user, login } = useAuth();
  const [accountDeleted, setAccountDeleted] = useState<boolean | null>(null);

  async function finish(deleted: boolean) {
    setAccountDeleted(deleted);
    await forgetSession();
  }

  if (accountDeleted !== null) {
    return <p role="status">{deletedNotice(accountDeleted)}</p>;
  }
  if (status === "loading") return <p>Carregando...</p>;
  if (status !== "signedIn" || !user) {
    return (
      <div>
        <Button onClick={() => void login("/excluir-conta")}>Entrar para excluir</Button>
      </div>
    );
  }
  return (
    <>
      <p>Você entrou como {user.email ?? user.name}.</p>
      <DeleteAccountForm onDeleted={(deleted) => void finish(deleted)} />
    </>
  );
}

/**
 * Página pública de exclusão de conta exigida pela Google Play. O cliente exclui só a conta do MostraAi; quem
 * tem negócio usa a Conta Maaxis, que é a das empresas.
 */
export function AccountDeletionPage() {
  useEffect(() => {
    document.title = `Excluir minha conta - ${SITE.brand}`;
  }, []);

  const portal = maaxisEnv.portalUrl();
  const businessDeletionUrl = portal ? `${portal}/privacidade` : null;

  return (
    <PageContent>
      <Hero>
        <Title>Excluir minha conta do {SITE.brand}</Title>
        <Subtitle>
          Você pode excluir a sua conta e os seus dados pessoais a qualquer momento.
        </Subtitle>
      </Hero>

      <Section>
        <Card>
          <Body>
            <h2>O que é excluído</h2>
            <ul>
              <li>Suas lojas favoritas.</li>
              <li>Os avisos registrados nos seus aparelhos pelo app {SITE.brand}.</li>
              <li>Seu nome, e-mail e WhatsApp guardados no {SITE.brand}.</li>
            </ul>

            <h2>O que continua</h2>
            <ul>
              <li>
                Pedidos e agendamentos já feitos ficam no histórico da loja, sem o seu nome e sem o
                WhatsApp informado no pedido. As outras observações que você escreveu continuam lá.
              </li>
              <li>
                Agendamentos marcados não são cancelados. Se não for mais, cancele antes em{" "}
                <a href="/meus-agendamentos">Meus agendamentos</a>.
              </li>
              <li>
                E-mail, senha, nome e WhatsApp valem também nos outros aplicativos da M.A. Axis em
                que você usa o mesmo login: neles nada muda. Se você não usa nenhum outro, o login
                também é apagado.
              </li>
              <li>Se você trabalha em uma loja, seu acesso de trabalho continua.</li>
            </ul>

            <h2>Como excluir</h2>
            <p>
              No app {SITE.brand}, abra Perfil e toque em &quot;Excluir minha conta do
              MostraAi&quot;. Ou exclua por aqui:
            </p>
            <DeleteHere />

            <h2>Se não conseguir entrar</h2>
            <p>
              Envie um e-mail para o endereço abaixo, a partir do mesmo e-mail da sua conta, pedindo
              a exclusão. Não é preciso reinstalar nenhum app.
            </p>
            <ActionLink href="mailto:maaxis.tech@gmail.com">
              <Mail size={16} />
              maaxis.tech@gmail.com
            </ActionLink>

            <h2>Tem um negócio?</h2>
            <p>
              O painel da loja e os apps de produtor e de parceiro usam a Conta Maaxis, das
              empresas. A exclusão completa dela é feita na página de privacidade da conta. Se você
              é dono(a) de um negócio, a loja, os produtos, as categorias e as imagens do cardápio
              deixam de existir junto com a empresa.
            </p>
            {businessDeletionUrl ? (
              <ActionLink href={businessDeletionUrl}>Excluir a Conta Maaxis</ActionLink>
            ) : null}

            <h2>O que pode ser mantido, e por quê</h2>
            <p>
              Alguns registros podem ser guardados por um tempo limitado quando a lei exige ou para
              comprovação legal, como registros fiscais e contábeis de transações e o registro de
              que você aceitou os termos. Esses registros não incluem o seu perfil nem o seu
              cardápio.
            </p>
          </Body>

          <LegalNote>
            Página pública para referência na Google Play e demais lojas de aplicativos. Link
            direto: /excluir-conta
          </LegalNote>
        </Card>
      </Section>
    </PageContent>
  );
}
