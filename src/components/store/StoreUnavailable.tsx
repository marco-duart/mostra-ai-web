import { styled } from "@/theme/stitches.config";
import { PageContent } from "@/components/layout/PageContent";

const CenterState = styled("div", {
  display: "grid",
  placeItems: "center",
  minHeight: "60dvh",
  padding: "$5",
  textAlign: "center",
  color: "$textMuted",
});

const Title = styled("h1", {
  margin: 0,
  marginBottom: "$2",
  fontSize: "$xl",
  fontWeight: "$bold",
  color: "$text",
});

/**
 * A loja não está no ar (desativada, empresa suspensa, sem cardápio montado ou endereço que não existe): o servidor
 * responde 404 "Loja indisponível no momento". Não existe mais "cardápio vazio por assinatura".
 */
export function StoreUnavailable() {
  return (
    <PageContent>
      <CenterState>
        <div>
          <Title>Loja indisponível no momento</Title>
          <p>Este cardápio não está no ar agora. Tente de novo mais tarde.</p>
        </div>
      </CenterState>
    </PageContent>
  );
}
