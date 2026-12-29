import { useEffect } from "react";
import { ExternalLink } from "lucide-react";
import { PageContent } from "@/components/layout/PageContent";
import { Card, Section } from "@/components/ui/Card";
import { SITE } from "@/constants/site";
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

  a: {
    color: "$primary",
    textDecoration: "underline",
    textUnderlineOffset: "2px",
  },
});

const LegalNote = styled("p", {
  marginTop: "$5",
  color: "$textSubtle",
  fontSize: "$sm",

  a: {
    color: "$primary",
    textDecoration: "underline",
    textUnderlineOffset: "2px",
  },
});

// Texto final: dono (ver REESTRUTURACAO-ECOSSISTEMA.md, seção 7).
export function TermsPage() {
  useEffect(() => {
    document.title = `Termos de Uso - ${SITE.brand}`;
  }, []);

  return (
    <PageContent>
      <Hero>
        <Title>Termos de Uso</Title>
        <Subtitle>
          Estas são as regras de uso do {SITE.brand}, o serviço de cardápio e catálogo digital para
          quem vende com paixão.
        </Subtitle>
      </Hero>

      <Section>
        <Card>
          <Body>
            <h2>Conta Maaxis</h2>
            <p>
              Para usar o painel do lojista e para agendar serviços, você entra com a sua conta
              Maaxis. A criação e o uso da conta seguem os{" "}
              <a href={SITE.accountTermsUrl}>Termos de Uso da conta Maaxis</a> e a{" "}
              <a href={SITE.accountPrivacyUrl}>Política de Privacidade da conta</a>.
            </p>

            <h2>O que é específico do {SITE.brand}</h2>
            <ul>
              <li>
                <strong>Vitrine pública:</strong> o conteúdo do cardápio (produtos, preços, fotos e
                locais) é responsabilidade de quem publica a loja.
              </li>
              <li>
                <strong>Mesas e comanda:</strong> o link ou QR da mesa vale só enquanto a mesa
                estiver aberta. A comanda digital é do Suporte Axis e o cálculo é feito pelo
                sistema.
              </li>
              <li>
                <strong>Agendamentos:</strong> dependem da aprovação do negócio. Você pode cancelar
                pelo site ou pelo app até o horário marcado; depois disso, fale direto com o
                negócio.
              </li>
              <li>
                <strong>Plano:</strong> o {SITE.brand} é gratuito com limites. Limites maiores vêm
                do Suporte Axis, contratado com a M.A. Axis, e não por compra dentro do app.
              </li>
            </ul>

            <h2>Dúvidas</h2>
            <p>
              Fale com a gente pela página <a href="/contact">Fale conosco</a>.
            </p>
          </Body>

          <LegalNote>
            Para saber como tratamos seus dados pessoais, veja nossa{" "}
            <a href="/privacy">Política de Privacidade</a>. Página pública para referência em lojas
            de aplicativos e parceiros. Link direto: /terms{" "}
            <ExternalLink size={14} style={{ verticalAlign: "text-bottom" }} />
          </LegalNote>
        </Card>
      </Section>
    </PageContent>
  );
}
