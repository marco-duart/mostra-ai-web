import { useEffect } from "react";
import { Mail } from "lucide-react";
import { PageContent } from "@/components/layout/PageContent";
import { Card, Section } from "@/components/ui/Card";
import { SITE } from "@/constants/site";
import { maaxisEnv } from "@/config/env";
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

/**
 * Página pública de exclusão de conta exigida pela Google Play (uma URL por app). A conta do MostraAi é a conta
 * Maaxis: a exclusão acontece no portal da conta e vale para todos os sistemas.
 */
export function AccountDeletionPage() {
  useEffect(() => {
    document.title = `Excluir minha conta - ${SITE.brand}`;
  }, []);

  const portal = maaxisEnv.portalUrl();
  const privacyUrl = portal ? `${portal}/privacidade` : null;

  return (
    <PageContent>
      <Hero>
        <Title>Excluir minha conta</Title>
        <Subtitle>
          Você pode pedir a exclusão da sua conta e dos seus dados pessoais a qualquer momento.
        </Subtitle>
      </Hero>

      <Section>
        <Card>
          <Body>
            <h2>A sua conta é a conta Maaxis</h2>
            <p>
              Para usar o {SITE.brand} você entra com a sua conta Maaxis, a mesma usada em outros
              sistemas da Maaxis (como Dita, Profyla e Rasttro). Por isso a exclusão é feita na
              página da conta e vale para tudo de uma vez.
            </p>

            <h2>Passo a passo</h2>
            <ol>
              <li>Abra a página de privacidade da sua conta Maaxis (botão abaixo).</li>
              <li>Entre com o seu e-mail e a sua senha, se pedir.</li>
              <li>Escolha &quot;Excluir minha conta&quot; e confirme.</li>
            </ol>
            {privacyUrl ? (
              <ActionLink href={privacyUrl}>Abrir a página de exclusão da conta</ActionLink>
            ) : null}
            <p>
              Dentro do {SITE.brand} também dá para chegar lá: no painel, abra &quot;Loja&quot; e
              toque em &quot;Excluir minha conta Maaxis&quot;; nos apps, vá em Perfil e toque em
              &quot;Excluir minha conta&quot;.
            </p>

            <h2>Se não conseguir entrar</h2>
            <p>
              Envie um e-mail para o endereço abaixo, a partir do mesmo e-mail da sua conta, pedindo
              a exclusão. Não é preciso reinstalar nenhum app.
            </p>
            <ActionLink href="mailto:maaxis.tech@gmail.com">
              <Mail size={16} />
              maaxis.tech@gmail.com
            </ActionLink>

            <h2>O que é excluído</h2>
            <ul>
              <li>Dados da conta (nome, e-mail, telefone e foto).</li>
              <li>
                Favoritos, agendamentos e mensagens ligados à conta, e as notificações registradas
                nos apps {SITE.brand}.
              </li>
              <li>
                Se você é dono(a) de um negócio, a loja, os produtos, as categorias e as imagens do
                cardápio deixam de existir junto com a empresa.
              </li>
            </ul>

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
