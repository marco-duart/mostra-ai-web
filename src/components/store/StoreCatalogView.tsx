import { useEffect, useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { styled } from "@/theme/stitches.config";
import { PageContent } from "@/components/layout/PageContent";
import { Section, SectionTitle, Card } from "@/components/ui/Card";
import { StoreHeader } from "@/components/store/StoreHeader";
import { LocationsList } from "@/components/store/LocationsList";
import { MenuList } from "@/components/store/MenuList";
import { ContactForm } from "@/components/store/ContactForm";
import { StoreJobs } from "@/components/store/StoreJobs";
import { LogoSpinner } from "@/components/ui/LogoSpinner";
import { useStoreCatalog } from "@/hooks/useStoreCatalog";
import { getStoreThemeVars, resolveCatalogLabel } from "@/utils/format";
import { AccountPill } from "@/components/store/AccountPill";
import { StoreUnavailable } from "@/components/store/StoreUnavailable";

const CenterState = styled("div", {
  display: "grid",
  placeItems: "center",
  minHeight: "60dvh",
  padding: "$5",
  textAlign: "center",
  color: "$textMuted",
});

const ScheduleLink = styled(Link, {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "$4 $5",
  borderRadius: "$md",
  backgroundColor: "$primary",
  color: "$primaryContrast",
  fontWeight: "$semibold",
  fontSize: "$md",
  textAlign: "center",
});

interface Props {
  slug: string | undefined;
  /** Renderizado fixo no rodapé, abaixo do catálogo - usado pelo botão "Chamar garçom" na página de mesa. */
  footer?: ReactNode;
  /** Mostra o "Entrar" discreto no topo (some na página de mesa, onde ninguém precisa entrar). */
  showAccount?: boolean;
  /** Mostra "Estamos contratando" (vagas do Profyla). Só na página pública da loja; a página de mesa não mostra. */
  showJobs?: boolean;
}

/**
 * Corpo do catálogo de uma loja (header, cardápio, locais, contato).
 * Compartilhado pela página pública da loja (/:slug) e pela página de mesa
 * (/:slug/mesa/:token), que renderiza o mesmo catálogo com um botão extra
 * de "Chamar garçom" fixo no rodapé.
 */
export function StoreCatalogView({ slug, footer, showAccount = true, showJobs = true }: Props) {
  const state = useStoreCatalog(slug);

  const themeVars = useMemo(() => {
    if (state.status !== "success") return null;
    return getStoreThemeVars(
      state.data.store.theme_primary_color,
      state.data.store.theme_secondary_color,
    ) as React.CSSProperties;
  }, [state]);

  useEffect(() => {
    if (state.status === "success") {
      document.title = `${state.data.store.name} — MostraAi`;
    }
  }, [state]);

  if (state.status === "loading") {
    return (
      <CenterState>
        <LogoSpinner label="Carregando cardápio..." />
      </CenterState>
    );
  }
  if (state.status === "not_found") {
    return <StoreUnavailable />;
  }
  if (state.status === "error") {
    return (
      <CenterState>
        <div>
          <p>Não foi possível carregar esta loja.</p>
          <small>{state.message}</small>
        </div>
      </CenterState>
    );
  }

  const { store, current_location, locations, menu, jobs } = state.data;
  const catalogLabel = resolveCatalogLabel(
    store.offering_type,
    store.is_consumption,
    store.is_mixed_consumption,
  );
  const hasServices = menu.some((category) =>
    category.products.some((product) => product.item_type === "SERVICE"),
  );

  return (
    <div style={{ ...(themeVars ?? {}), position: "relative" }}>
      {showAccount ? <AccountPill /> : null}
      <PageContent>
        <StoreHeader store={store} isOpen={current_location?.is_open_now} />

        {hasServices && (
          <Section tight>
            <ScheduleLink to={`/${slug}/agendar`}>Agendar serviço</ScheduleLink>
          </Section>
        )}

        {menu.length > 0 && (
          <Section>
            <SectionTitle>{catalogLabel}</SectionTitle>
            <MenuList menu={menu} />
          </Section>
        )}

        {(current_location || locations.length > 0) && (
          <Section>
            <SectionTitle>Onde encontrar</SectionTitle>
            <LocationsList
              locations={locations.length ? locations : current_location ? [current_location] : []}
            />
          </Section>
        )}

        {showJobs && jobs.length > 0 && (
          <Section aria-labelledby="estamos-contratando">
            <SectionTitle id="estamos-contratando">Estamos contratando</SectionTitle>
            <StoreJobs jobs={jobs} />
          </Section>
        )}

        <Section>
          <SectionTitle>Fale com {store.name}</SectionTitle>
          <Card>
            <ContactForm slug={slug!} />
          </Card>
        </Section>
      </PageContent>
      {footer}
    </div>
  );
}
