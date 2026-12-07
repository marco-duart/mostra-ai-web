import { useMemo, type CSSProperties, type PropsWithChildren } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  MapPin,
  Package,
  Palette,
  Tags,
  LogOut,
  UserCircle,
  LifeBuoy,
  Store,
  Users,
  QrCode,
  Sparkles,
  Calendar,
} from "lucide-react";
import { styled } from "@/theme/stitches.config";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/contexts/AuthContext";
import { useProducerStoreQuery } from "@/hooks/useProducerStore";
import { ProducerBrandLogo } from "@/components/producer/ProducerBrandLogo";
import { getStoreThemeVars, resolveCatalogLabel } from "@/utils/format";

const Wrap = styled("div", {
  minHeight: "100dvh",
  background:
    "radial-gradient(1200px 400px at 8% -10%, rgba(64,63,185,0.2), transparent), radial-gradient(1100px 420px at 92% 0%, rgba(239,62,65,0.12), transparent), $bg",
});

const Header = styled("header", {
  position: "sticky",
  top: 0,
  zIndex: 20,
  backgroundColor: "rgba(15,15,16,0.84)",
  borderBottom: "1px solid $border",
  backdropFilter: "blur(8px)",
});

const HeaderInner = styled("div", {
  maxWidth: "1200px",
  margin: "0 auto",
  padding: "$3 $4",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "$3",
});

const Brand = styled(Link, {
  display: "inline-flex",
  alignItems: "center",
  gap: "$2",
  fontWeight: "$semibold",
});

const BrandText = styled("div", {
  display: "grid",
  gap: 2,
});

const BrandLabel = styled("strong", {
  fontSize: "$sm",
  lineHeight: 1.1,
});

const Body = styled("div", {
  maxWidth: "1200px",
  margin: "0 auto",
  display: "grid",
  gridTemplateColumns: "1fr",
  gap: "$4",
  padding: "$4",
  "@lg": {
    gridTemplateColumns: "260px minmax(0, 1fr)",
  },
});

const Sidebar = styled("aside", {
  display: "flex",
  flexDirection: "row",
  gap: "$2",
  overflowX: "auto",
  paddingBottom: "$1",
  "@lg": {
    display: "flex",
    flexDirection: "column",
    position: "sticky",
    top: 86,
    alignSelf: "start",
  },
});

const NavItem = styled(NavLink, {
  display: "inline-flex",
  alignItems: "center",
  gap: "$2",
  whiteSpace: "nowrap",
  border: "1px solid $border",
  color: "$textMuted",
  backgroundColor: "$surface",
  borderRadius: "$md",
  padding: "$2 $3",
  fontSize: "$sm",
  transition: "all 140ms ease",
  "&.active": {
    color: "$text",
    borderColor: "$primaryBorder",
    backgroundColor: "$primarySoft",
  },
});

const Main = styled("section", {
  display: "flex",
  flexDirection: "column",
  gap: "$4",
});

const OrgSelect = styled("select", {
  maxWidth: 200,
  borderRadius: "$md",
  border: "1px solid $border",
  backgroundColor: "$surface",
  color: "$text",
  padding: "$2 $3",
  fontSize: "$sm",
  "&:focus-visible": {
    outline: "none",
    borderColor: "$primaryBorder",
  },
});

const SupportBand = styled("div", {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "$2",
  padding: "$2 $4",
  backgroundColor: "$primarySoft",
  borderBottom: "1px solid $primaryBorder",
  color: "$text",
  fontSize: "$sm",
  textAlign: "center",
});

const StoreName = styled("small", {
  color: "$textMuted",
  display: "block",
  maxWidth: 200,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});

export function ProducerShell({ children }: PropsWithChildren) {
  const { currentOrg, organizations, selectOrg, portalUrl, logout } = useAuth();
  const store = currentOrg
    ? { slug: currentOrg.store.slug, name: currentOrg.organization.name }
    : null;
  const storeQuery = useProducerStoreQuery();
  // "Ver cardápio", "Ver catálogo" ou "Ver serviços", como o cliente vê a loja.
  const profile = storeQuery.data;
  const catalogLabel = profile
    ? resolveCatalogLabel(profile.offeringType, profile.isConsumption)
    : "Catálogo";
  const catalogUrl = store?.slug
    ? `http://mostraai.app.br/${store.slug}`
    : "http://mostraai.app.br";

  // Aplica as cores de tema definidas no perfil da loja em toda a area do produtor,
  // nao apenas na pagina publica do cliente final.
  const themeVars = useMemo(() => {
    if (!storeQuery.data) return undefined;
    return getStoreThemeVars(
      storeQuery.data.themePrimaryColor,
      storeQuery.data.themeSecondaryColor,
    ) as CSSProperties;
  }, [storeQuery.data]);

  const nav = useMemo(
    () => [
      { to: "/producer", label: "Resumo", icon: <LayoutDashboard size={16} /> },
      { to: "/producer/store", label: "Loja", icon: <Store size={16} /> },
      { to: "/producer/products", label: "Produtos", icon: <Package size={16} /> },
      { to: "/producer/categories", label: "Categorias", icon: <Tags size={16} /> },
      { to: "/producer/locations", label: "Locais", icon: <MapPin size={16} /> },
      { to: "/producer/team", label: "Equipe", icon: <Users size={16} /> },
      { to: "/producer/tables", label: "Mesas", icon: <QrCode size={16} /> },
      { to: "/producer/agenda", label: "Agenda", icon: <Calendar size={16} /> },
      { to: "/producer/novidades", label: "Novidades", icon: <Sparkles size={16} /> },
    ],
    [],
  );

  return (
    <Wrap style={themeVars}>
      <Header>
        <HeaderInner>
          <div>
            <Brand to="/producer">
              <ProducerBrandLogo size={34} variant="circle" frame="none" />
              <BrandText>
                <BrandLabel>Painel do lojista</BrandLabel>
                <StoreName>{store?.name ?? "Sem negócio"}</StoreName>
              </BrandText>
            </Brand>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            {organizations.length > 1 ? (
              <OrgSelect
                aria-label="Negócio em uso"
                value={currentOrg?.organization.id ?? ""}
                onChange={(event) => selectOrg(event.target.value)}
              >
                {organizations.map((item) => (
                  <option key={item.organization.id} value={item.organization.id}>
                    {item.organization.name}
                  </option>
                ))}
              </OrgSelect>
            ) : null}
            {portalUrl ? (
              <a href={portalUrl} target="_blank" rel="noreferrer">
                <Button variant="secondary" size="sm" as="span">
                  <UserCircle size={14} />
                  Minha conta Maaxis
                </Button>
              </a>
            ) : null}
            <Button variant="secondary" size="sm" onClick={() => void logout()}>
              <LogOut size={14} />
              Sair
            </Button>
          </div>
        </HeaderInner>
      </Header>

      {currentOrg?.support ? (
        <SupportBand role="status">
          <LifeBuoy size={16} />
          Suporte M.A. Axis em atendimento
        </SupportBand>
      ) : null}

      <Body>
        <Sidebar>
          {nav.map((item) => (
            <NavItem key={item.to} to={item.to} end={item.to === "/producer"}>
              {item.icon}
              {item.label}
            </NavItem>
          ))}
          <NavItem to={catalogUrl} target="_blank" rel="noreferrer">
            <Palette size={16} />
            Ver {catalogLabel.toLowerCase()}
          </NavItem>
        </Sidebar>

        <Main>{children}</Main>
      </Body>
    </Wrap>
  );
}
