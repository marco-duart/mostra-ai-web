import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { PlanLimitNotice } from "@/components/producer/PlanLimitNotice";
import { usePlanLimit } from "@/hooks/usePlanLimit";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ProducerShell } from "@/components/producer/ProducerShell";
import {
  ProducerCard,
  ProducerMuted,
  ProducerPageHero,
  ProducerPill,
  ProducerRow,
  ProducerSectionTitle,
  ProducerStack,
} from "@/components/producer/ProducerUI";
import {
  useCreateProducerCategoryMutation,
  useArchiveProducerCategoryMutation,
  useProducerCategoriesQuery,
  useReorderProducerCategoriesMutation,
} from "@/hooks/useProducerCategories";
import {
  ARCHIVE_TEXT,
  CATEGORY_NAME_MAX,
  classifyCatalogError,
  sortCategories,
  validateCategoryName,
} from "@/lib/catalog";

export function ProducerCategoriesPage() {
  const planLimit = usePlanLimit();
  const categoriesQuery = useProducerCategoriesQuery();
  const createCategory = useCreateProducerCategoryMutation();
  const archiveCategory = useArchiveProducerCategoryMutation();
  const reorderCategories = useReorderProducerCategoriesMutation();

  const [name, setName] = useState("");

  const categories = useMemo(
    () => sortCategories(categoriesQuery.data ?? []),
    [categoriesQuery.data],
  );

  /** Mostra o aviso de plano ou a mensagem do erro (categoria alterada em outro lugar recarrega a lista). */
  const showError = (err: unknown) => {
    const error = classifyCatalogError(err);
    if (error.kind === "plan-limit") {
      planLimit.handle(err);
      return;
    }
    if (error.kind === "version-conflict") void categoriesQuery.refetch();
    toast.error(error.message);
  };

  const onCreate = async () => {
    const invalid = validateCategoryName(name);
    if (invalid) {
      toast.error(invalid);
      return;
    }
    try {
      await createCategory.mutateAsync({ name: name.trim() });
      setName("");
      toast.success("Categoria criada.");
    } catch (err) {
      showError(err);
    }
  };

  const onArchive = async (id: string) => {
    if (!window.confirm(ARCHIVE_TEXT.category.confirm)) return;
    try {
      await archiveCategory.mutateAsync(id);
      toast.success(ARCHIVE_TEXT.category.success);
    } catch (err) {
      showError(err);
    }
  };

  const swap = async (index: number, direction: -1 | 1) => {
    const next = index + direction;
    if (next < 0 || next >= categories.length) return;

    const cloned = [...categories];
    const current = cloned[index];
    cloned[index] = cloned[next];
    cloned[next] = current;

    try {
      await reorderCategories.mutateAsync({ ids: cloned.map((item) => item.id) });
      toast.success("Ordem atualizada.");
    } catch (err) {
      showError(err);
    }
  };

  return (
    <ProducerShell>
      <ProducerStack>
        {planLimit.limit ? (
          <PlanLimitNotice limit={planLimit.limit} onDismiss={planLimit.clear} />
        ) : null}
        <ProducerCard>
          <ProducerPageHero
            stepLabel="Estrutura"
            title="Categorias"
            subtitle="Crie, reordene e arquive categorias para manter o cardápio organizado. Elas são compartilhadas com os outros sistemas da sua conta Maaxis."
          />
        </ProducerCard>

        <ProducerCard>
          <ProducerSectionTitle>Nova categoria</ProducerSectionTitle>
          <ProducerRow>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Lanches artesanais"
              maxLength={CATEGORY_NAME_MAX}
              aria-label="Nome da categoria"
            />
            <Button onClick={onCreate} disabled={createCategory.isPending}>
              {createCategory.isPending ? "Criando..." : "Criar"}
            </Button>
          </ProducerRow>
        </ProducerCard>

        <ProducerCard>
          <ProducerSectionTitle>Lista e ordenação</ProducerSectionTitle>
          {categories.length === 0 ? (
            <ProducerMuted>Nenhuma categoria ainda.</ProducerMuted>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {categories.map((category, index) => (
                <div
                  key={category.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    border: "1px solid rgba(255,255,255,0.08)",
                    borderRadius: 12,
                    padding: "10px 12px",
                    backgroundColor: "#212125",
                  }}
                >
                  <strong style={{ flex: 1 }}>{category.name}</strong>
                  {category.status === "PAUSED" ? (
                    <ProducerPill title="Categoria pausada: não aparece no cardápio">
                      Pausada
                    </ProducerPill>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => swap(index, -1)}
                    disabled={index === 0}
                  >
                    Subir
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => swap(index, 1)}
                    disabled={index === categories.length - 1}
                  >
                    Descer
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => onArchive(category.id)}>
                    {ARCHIVE_TEXT.category.button}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </ProducerCard>
      </ProducerStack>
    </ProducerShell>
  );
}
