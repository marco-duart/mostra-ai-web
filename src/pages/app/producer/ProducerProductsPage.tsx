import { useMemo, useState, type ChangeEvent, type CSSProperties, type FormEvent } from "react";
import toast from "react-hot-toast";
import { PlanLimitNotice } from "@/components/producer/PlanLimitNotice";
import { CatalogBadge } from "@/components/producer/CatalogBadge";
import { usePlanLimit } from "@/hooks/usePlanLimit";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/Button";
import { FieldGroup, FieldLabel, Input, Textarea } from "@/components/ui/Input";
import { ProducerShell } from "@/components/producer/ProducerShell";
import {
  ProducerCard,
  ProducerGrid,
  ProducerMuted,
  ProducerPageHero,
  ProducerSectionTitle,
  ProducerStack,
} from "@/components/producer/ProducerUI";
import {
  useArchiveProducerProductMutation,
  useCreateProducerProductMutation,
  useProducerProductsQuery,
  useUpdateProducerProductMutation,
  useUpdateProducerProductSchedulingMutation,
  useUploadProducerProductImageMutation,
} from "@/hooks/useProducerProducts";
import { useProducerCategoriesQuery } from "@/hooks/useProducerCategories";
import { useProducerStoreQuery } from "@/hooks/useProducerStore";
import {
  ARCHIVE_TEXT,
  PRICE_MODE_OPTIONS,
  PRODUCT_DESCRIPTION_MAX,
  PRODUCT_DETAILS_MAX,
  PRODUCT_NAME_MAX,
  PRODUCT_UNIT_MAX,
  STOCK_FEATURE,
  availabilityAction,
  brazilToday,
  buildCreateDto,
  buildUpdateDto,
  canTrackStock,
  classifyCatalogError,
  draftFromProduct as catalogDraftFromProduct,
  emptyProductDraft,
  formatQuantity,
  isNegativeStock,
  priceLabel,
  productBadges,
  validateProductDraft,
  type ProductDraft,
} from "@/lib/catalog";
import { formatPrice } from "@/utils/format";
import type { PriceMode, ProducerProduct, ProductItemType } from "@/types/producer";

type Draft = ProductDraft & {
  // Agenda (só relevante quando a loja oferece Serviços) - salva por um
  // endpoint separado, igual ao mobile (ver onSaveScheduling).
  itemType: ProductItemType;
  isSchedulable: boolean;
  durationMinutes: string;
};

const emptyDraft: Draft = {
  ...emptyProductDraft,
  itemType: "PRODUCT",
  isSchedulable: true,
  durationMinutes: "",
};

function draftFromProduct(product: ProducerProduct): Draft {
  return {
    ...catalogDraftFromProduct(product),
    itemType: product.itemType,
    isSchedulable: product.isSchedulable ?? true,
    durationMinutes: product.durationMinutes ? String(product.durationMinutes) : "",
  };
}

const selectStyle: CSSProperties = {
  width: "100%",
  padding: "12px 14px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.08)",
  background: "#212125",
  color: "#f5f5f7",
};

/** Falta de "recurso" do plano para o controle de estoque, no mesmo aviso dos limites (F2b). */
const STOCK_BLOCKED = { feature: STOCK_FEATURE, limit: null, current: null } as const;

export function ProducerProductsPage() {
  const planLimit = usePlanLimit();
  const { currentOrg } = useAuth();
  const productsQuery = useProducerProductsQuery();
  const categoriesQuery = useProducerCategoriesQuery();
  const storeQuery = useProducerStoreQuery();
  const createProduct = useCreateProducerProductMutation();
  const updateProduct = useUpdateProducerProductMutation();
  const updateScheduling = useUpdateProducerProductSchedulingMutation();
  const archiveProduct = useArchiveProducerProductMutation();
  const uploadImage = useUploadProducerProductImageMutation();

  const offeringType = storeQuery.data?.offeringType;
  const storeOffersServices = offeringType === "SERVICE" || offeringType === "BOTH";
  const stockAllowed = canTrackStock(currentOrg?.entitlement);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);

  const categories = categoriesQuery.data ?? [];
  const categoryById = useMemo(
    () => new Map((categoriesQuery.data ?? []).map((category) => [category.id, category])),
    [categoriesQuery.data],
  );

  const sortedProducts = useMemo(
    () => [...(productsQuery.data ?? [])].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    [productsQuery.data],
  );
  const today = brazilToday();

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const closeForm = () => {
    setEditing(false);
    setDraft(emptyDraft);
  };

  const onNew = () => {
    setDraft(emptyDraft);
    setEditing(true);
  };

  const onEdit = (product: ProducerProduct) => {
    setDraft(draftFromProduct(product));
    setEditing(true);
  };

  /** Trata o erro de uma gravação: aviso de plano, "alterado em outro lugar" (recarrega) ou a mensagem. */
  const handleWriteError = async (err: unknown) => {
    const error = classifyCatalogError(err);
    if (error.kind === "plan-limit") {
      planLimit.handle(err);
      return;
    }
    if (error.kind === "version-conflict") {
      toast.error(error.message);
      const fresh = await productsQuery.refetch();
      const product = fresh.data?.find((item) => item.id === draft.id);
      if (product) setDraft(draftFromProduct(product));
      else closeForm();
      return;
    }
    toast.error(error.message);
  };

  const onFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadImage.mutateAsync(file);
      set("imageUrl", uploaded.imageUrl);
      toast.success("Imagem enviada.");
    } catch (err) {
      toast.error(classifyCatalogError(err).message);
    } finally {
      event.target.value = "";
    }
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    planLimit.clear();
    const original = draft.id
      ? ((productsQuery.data ?? []).find((product) => product.id === draft.id) ?? null)
      : null;
    const invalid = validateProductDraft(draft, { stockAllowed, original });
    if (invalid) {
      toast.error(invalid);
      return;
    }

    try {
      if (draft.id && original) {
        const dto = buildUpdateDto(draft, original);
        if (Object.keys(dto).length === 0) {
          toast.success("Nada para salvar: o produto já está assim.");
          closeForm();
          return;
        }
        await updateProduct.mutateAsync({ id: draft.id, dto, version: draft.version });
        toast.success("Produto atualizado.");
      } else {
        await createProduct.mutateAsync(buildCreateDto(draft));
        toast.success("Produto criado.");
      }
      closeForm();
    } catch (err) {
      await handleWriteError(err);
    }
  };

  const onArchive = async (id: string) => {
    if (!window.confirm(ARCHIVE_TEXT.product.confirm)) return;
    try {
      await archiveProduct.mutateAsync(id);
      toast.success(ARCHIVE_TEXT.product.success);
      if (draft.id === id) closeForm();
    } catch (err) {
      toast.error(classifyCatalogError(err).message);
    }
  };

  const onToggleAvailability = async (product: ProducerProduct) => {
    const action = availabilityAction(product, today);
    try {
      await updateProduct.mutateAsync({
        id: product.id,
        dto: { isAvailable: action.makeAvailable },
        version: product.version,
      });
      toast.success(action.makeAvailable ? "Produto ativado." : "Produto pausado.");
    } catch (err) {
      const error = classifyCatalogError(err);
      if (error.kind === "version-conflict") void productsQuery.refetch();
      if (!planLimit.handle(err)) toast.error(error.message);
    }
  };

  const editingProduct = draft.id
    ? ((productsQuery.data ?? []).find((product) => product.id === draft.id) ?? null)
    : null;

  const schedulingHasChanges = editingProduct
    ? draft.itemType !== editingProduct.itemType ||
      (draft.itemType === "SERVICE" &&
        (draft.isSchedulable !== (editingProduct.isSchedulable ?? true) ||
          (draft.isSchedulable &&
            Number(draft.durationMinutes || 0) !== (editingProduct.durationMinutes ?? 0))))
    : false;

  const onSaveScheduling = async () => {
    if (!draft.id) return;

    let dto: { itemType: ProductItemType; isSchedulable?: boolean; durationMinutes?: number };
    if (draft.itemType === "PRODUCT") {
      dto = { itemType: "PRODUCT" };
    } else {
      const duration = Number(draft.durationMinutes);
      if (draft.isSchedulable && (!duration || duration <= 0)) {
        toast.error("Informe quantos minutos dura o atendimento desse serviço.");
        return;
      }
      dto = {
        itemType: "SERVICE",
        isSchedulable: draft.isSchedulable,
        ...(duration > 0 ? { durationMinutes: duration } : {}),
      };
    }

    try {
      const saved = await updateScheduling.mutateAsync({
        id: draft.id,
        dto,
        version: draft.version,
      });
      // A versão mudou: a próxima gravação precisa dela, senão o servidor acusa conflito com a própria tela.
      set("version", saved.version);
      toast.success("Configuração de agenda salva.");
    } catch (err) {
      await handleWriteError(err);
    }
  };

  const isQuote = draft.priceMode === "QUOTE";
  const tracksStockNow = editingProduct?.trackStock ?? false;
  const stockQuantity = editingProduct?.stockQuantity ?? null;
  const stockNegative = isNegativeStock(stockQuantity);

  return (
    <ProducerShell>
      <ProducerStack>
        {planLimit.limit ? (
          <PlanLimitNotice limit={planLimit.limit} onDismiss={planLimit.clear} />
        ) : null}
        <ProducerCard>
          <ProducerPageHero
            stepLabel="Catálogo"
            title="Produtos"
            subtitle="Cadastre, edite, pause e arquive itens. O catálogo é compartilhado com os outros sistemas da sua conta Maaxis."
          />
        </ProducerCard>

        <ProducerGrid>
          <ProducerCard>
            <ProducerSectionTitle>Catálogo atual</ProducerSectionTitle>
            <Button variant="secondary" size="sm" onClick={onNew}>
              Novo produto
            </Button>
            <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
              {sortedProducts.length === 0 ? (
                <ProducerMuted>Nenhum produto cadastrado.</ProducerMuted>
              ) : (
                sortedProducts.map((product) => {
                  const category = product.categoryId
                    ? categoryById.get(product.categoryId)
                    : undefined;
                  const action = availabilityAction(product, today);
                  return (
                    <article
                      key={product.id}
                      style={{
                        border: "1px solid rgba(255,255,255,0.08)",
                        borderRadius: 12,
                        padding: 12,
                        backgroundColor: "#212125",
                        display: "grid",
                        gap: 8,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <strong>{product.name}</strong>
                        <span>
                          {priceLabel(product.priceMode, product.price, product.unit, formatPrice)}
                        </span>
                      </div>
                      <ProducerMuted>
                        Categoria:{" "}
                        {product.categoryId ? (category?.name ?? "(sem nome)") : "Sem categoria"}
                      </ProducerMuted>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {productBadges(product, category, today).map((badge) => (
                          <CatalogBadge key={badge.key} tone={badge.tone}>
                            {badge.label}
                          </CatalogBadge>
                        ))}
                      </div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <Button size="sm" variant="ghost" onClick={() => onEdit(product)}>
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onToggleAvailability(product)}
                        >
                          {action.label}
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => onArchive(product.id)}>
                          {ARCHIVE_TEXT.product.button}
                        </Button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </ProducerCard>

          <ProducerCard>
            <ProducerSectionTitle>
              {draft.id ? "Editar produto" : "Novo produto"}
            </ProducerSectionTitle>
            {editing ? (
              <form onSubmit={onSubmit}>
                <ProducerMuted style={{ marginBottom: 12 }}>
                  O catálogo é da sua conta Maaxis. Se a sua conta usa o Dita, este produto também
                  aparece lá, e o que você mudar aqui vale nos dois.
                </ProducerMuted>
                <FieldGroup>
                  <FieldLabel htmlFor="product_name">Nome</FieldLabel>
                  <Input
                    id="product_name"
                    value={draft.name}
                    maxLength={PRODUCT_NAME_MAX}
                    onChange={(event) => set("name", event.target.value)}
                  />
                </FieldGroup>
                <FieldGroup>
                  <FieldLabel htmlFor="product_price_mode">Tipo de preço</FieldLabel>
                  <select
                    id="product_price_mode"
                    value={draft.priceMode}
                    onChange={(event) => set("priceMode", event.target.value as PriceMode)}
                    style={selectStyle}
                  >
                    {PRICE_MODE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </FieldGroup>
                {isQuote ? (
                  <ProducerMuted style={{ marginBottom: 16 }}>
                    Sem preço: no cardápio aparece "Sob orçamento". Itens sob orçamento não entram
                    na comanda.
                  </ProducerMuted>
                ) : (
                  <FieldGroup>
                    <FieldLabel htmlFor="product_price">
                      {draft.priceMode === "FROM"
                        ? "Preço inicial (ex.: 12,90)"
                        : "Preço (ex.: 12,90)"}
                    </FieldLabel>
                    <Input
                      id="product_price"
                      inputMode="decimal"
                      value={draft.price}
                      onChange={(event) => set("price", event.target.value)}
                    />
                  </FieldGroup>
                )}
                <FieldGroup>
                  <FieldLabel htmlFor="product_unit">Unidade (opcional)</FieldLabel>
                  <Input
                    id="product_unit"
                    value={draft.unit}
                    maxLength={PRODUCT_UNIT_MAX}
                    placeholder="Ex.: un, kg, h"
                    onChange={(event) => set("unit", event.target.value)}
                  />
                </FieldGroup>
                <FieldGroup>
                  <FieldLabel htmlFor="product_description">Descrição curta</FieldLabel>
                  <Textarea
                    id="product_description"
                    value={draft.description}
                    maxLength={PRODUCT_DESCRIPTION_MAX}
                    onChange={(event) => set("description", event.target.value)}
                  />
                </FieldGroup>
                <FieldGroup>
                  <FieldLabel htmlFor="product_details">Detalhes (opcional)</FieldLabel>
                  <Textarea
                    id="product_details"
                    value={draft.details}
                    maxLength={PRODUCT_DETAILS_MAX}
                    onChange={(event) => set("details", event.target.value)}
                  />
                </FieldGroup>
                <FieldGroup>
                  <FieldLabel htmlFor="product_category">Categoria</FieldLabel>
                  <select
                    id="product_category"
                    value={draft.categoryId}
                    onChange={(event) => set("categoryId", event.target.value)}
                    style={selectStyle}
                  >
                    <option value="">Sem categoria</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.status === "PAUSED"
                          ? `${category.name} (pausada)`
                          : category.name}
                      </option>
                    ))}
                  </select>
                </FieldGroup>
                <FieldGroup>
                  <FieldLabel htmlFor="product_image">Imagem</FieldLabel>
                  <input id="product_image" type="file" accept="image/*" onChange={onFileChange} />
                </FieldGroup>
                {draft.imageUrl ? (
                  <img
                    src={draft.imageUrl}
                    alt="Prévia do produto"
                    style={{ width: "100%", height: 180, objectFit: "cover", borderRadius: 12 }}
                  />
                ) : null}

                <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
                  <input
                    type="checkbox"
                    checked={!draft.paused}
                    onChange={(event) => set("paused", !event.target.checked)}
                  />
                  Produto ativo no cardápio
                </label>

                <FieldGroup style={{ marginTop: 14 }}>
                  <FieldLabel htmlFor="product_sold_out_until">Esgotado até (opcional)</FieldLabel>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <Input
                      id="product_sold_out_until"
                      type="date"
                      value={draft.soldOutUntil}
                      onChange={(event) => set("soldOutUntil", event.target.value)}
                    />
                    {draft.soldOutUntil ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => set("soldOutUntil", "")}
                      >
                        Limpar
                      </Button>
                    ) : null}
                  </div>
                  <ProducerMuted style={{ marginTop: 6 }}>
                    Até essa data o item some do cardápio e volta sozinho no dia seguinte.
                  </ProducerMuted>
                </FieldGroup>

                <div
                  style={{
                    marginTop: 14,
                    border: "1px solid rgba(255,255,255,0.08)",
                    borderRadius: 12,
                    padding: 12,
                    display: "grid",
                    gap: 10,
                  }}
                >
                  <ProducerSectionTitle>Estoque</ProducerSectionTitle>
                  {!stockAllowed && !tracksStockNow ? (
                    <PlanLimitNotice limit={STOCK_BLOCKED} />
                  ) : null}
                  <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={draft.trackStock}
                      disabled={!stockAllowed && !tracksStockNow}
                      onChange={(event) => set("trackStock", event.target.checked)}
                    />
                    Controlar estoque deste produto
                  </label>
                  {draft.trackStock && !draft.id ? (
                    <FieldGroup>
                      <FieldLabel htmlFor="product_initial_stock">Estoque inicial</FieldLabel>
                      <Input
                        id="product_initial_stock"
                        inputMode="decimal"
                        value={draft.initialStock}
                        placeholder="Ex.: 48"
                        onChange={(event) => set("initialStock", event.target.value)}
                      />
                    </FieldGroup>
                  ) : null}
                  {draft.id && tracksStockNow ? (
                    <div style={{ display: "grid", gap: 6 }}>
                      <span>
                        Saldo atual (somente leitura):{" "}
                        <strong
                          data-testid="stock-balance"
                          style={stockNegative ? { color: "#ef4444" } : undefined}
                        >
                          {formatQuantity(stockQuantity) ?? "sem saldo"}
                        </strong>
                      </span>
                      {stockNegative ? (
                        <ProducerMuted style={{ color: "#ef4444" }} role="alert">
                          Saldo negativo: foram vendidas mais unidades do que o estoque registrado.
                        </ProducerMuted>
                      ) : null}
                      <ProducerMuted>
                        O saldo muda sozinho com as vendas e não pode ser editado por aqui.
                      </ProducerMuted>
                    </div>
                  ) : null}
                </div>

                {draft.id && storeOffersServices ? (
                  <div
                    style={{
                      marginTop: 14,
                      border: "1px solid rgba(255,255,255,0.08)",
                      borderRadius: 12,
                      padding: 12,
                      display: "grid",
                      gap: 10,
                    }}
                  >
                    <ProducerSectionTitle>Agenda</ProducerSectionTitle>
                    <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <input
                        type="checkbox"
                        checked={draft.itemType === "SERVICE"}
                        onChange={(event) =>
                          set("itemType", event.target.checked ? "SERVICE" : "PRODUCT")
                        }
                      />
                      Este produto é um serviço (aparece na Agenda)
                    </label>

                    {draft.itemType === "SERVICE" ? (
                      <>
                        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <input
                            type="checkbox"
                            checked={draft.isSchedulable}
                            onChange={(event) => set("isSchedulable", event.target.checked)}
                          />
                          Agendável (horário fixo)
                        </label>
                        <ProducerMuted>
                          Desligue se você atende por disponibilidade, sem reservar um horário exato
                          (o cliente recebe um prazo estimado em vez de uma hora marcada).
                        </ProducerMuted>

                        {draft.isSchedulable ? (
                          <FieldGroup>
                            <FieldLabel htmlFor="product_duration">
                              Duração do atendimento (minutos)
                            </FieldLabel>
                            <Input
                              id="product_duration"
                              value={draft.durationMinutes}
                              onChange={(event) => set("durationMinutes", event.target.value)}
                              placeholder="Ex.: 30"
                            />
                          </FieldGroup>
                        ) : null}
                      </>
                    ) : null}

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={onSaveScheduling}
                      disabled={!schedulingHasChanges || updateScheduling.isPending}
                    >
                      {updateScheduling.isPending
                        ? "Salvando..."
                        : schedulingHasChanges
                          ? "Salvar configuração de agenda"
                          : "Nenhuma alteração na agenda"}
                    </Button>
                  </div>
                ) : null}

                <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                  <Button
                    type="submit"
                    disabled={createProduct.isPending || updateProduct.isPending}
                  >
                    {createProduct.isPending || updateProduct.isPending
                      ? "Salvando..."
                      : "Salvar produto"}
                  </Button>
                  <Button variant="secondary" type="button" onClick={closeForm}>
                    Cancelar
                  </Button>
                </div>
              </form>
            ) : (
              <ProducerMuted>Selecione um produto para editar ou crie um novo.</ProducerMuted>
            )}
          </ProducerCard>
        </ProducerGrid>
      </ProducerStack>
    </ProducerShell>
  );
}
