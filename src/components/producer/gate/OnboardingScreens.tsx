import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import {
  AuthActions,
  AuthBody,
  AuthButton,
  AuthCard,
  AuthFieldGroup,
  AuthForm,
  AuthHint,
  AuthInput,
  AuthLabel,
  AuthSelect,
  OptionButton,
  OptionGrid,
  OptionHint,
  OptionLabel,
} from "@/components/auth/AuthCard";
import { selectOrganization } from "@/auth/session";
import { useAuth } from "@/contexts/AuthContext";
import { apiErrorMessage } from "@/lib/errors";
import { normalizeWhatsapp } from "@/lib/team";
import { organizationService, type CreateBusinessDto } from "@/services/organization.service";
import { producerService } from "@/services/producer.service";
import type { OfferingType } from "@/types/producer";
import { documentError, sanitizeDocument, type DocumentKind } from "@/utils/document";

const OFFERING_OPTIONS: { value: OfferingType; label: string; hint: string }[] = [
  { value: "PRODUCT", label: "Produtos", hint: "Vendo itens ou comida." },
  { value: "SERVICE", label: "Serviços", hint: "Presto serviços, sem produto." },
  { value: "BOTH", label: "Produtos e serviços", hint: "Vendo produtos e presto serviços." },
];

const CONSUMPTION_OPTIONS: { value: "YES" | "NO"; label: string; hint: string }[] = [
  { value: "YES", label: "Sim, são de consumo", hint: "Comida, bebida ou similares." },
  { value: "NO", label: "Não são de consumo", hint: "Mercadorias em geral." },
];

/** "Cadastre o seu negócio": nome, WhatsApp, cidade e (se quiser) CPF ou CNPJ. */
export function CreateBusinessForm({ onBack }: { onBack?: () => void }) {
  const { logout, refresh } = useAuth();
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [city, setCity] = useState("");
  const [document, setDocument] = useState("");
  const [documentType, setDocumentType] = useState<DocumentKind>("CPF");
  const [saving, setSaving] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      toast.error("Digite o nome do negócio com pelo menos 2 letras.");
      return;
    }
    const phone = normalizeWhatsapp(whatsapp);
    if (!phone) {
      toast.error("Digite um WhatsApp válido com DDD.");
      return;
    }
    const cleanDocument = sanitizeDocument(document);
    if (cleanDocument) {
      const problem = documentError(cleanDocument, documentType);
      if (problem) {
        toast.error(problem);
        return;
      }
    }

    const dto: CreateBusinessDto = {
      name: name.trim(),
      whatsapp: phone,
      ...(city.trim() ? { city: city.trim() } : {}),
      ...(cleanDocument ? { document: cleanDocument, documentType } : {}),
    };
    setSaving(true);
    try {
      const created = await organizationService.create(dto);
      // A empresa nova já vira a empresa em uso, antes de recarregar a lista.
      if (created.organization?.id) selectOrganization(created.organization.id);
      await refresh();
      toast.success("Negócio cadastrado.");
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthCard
      title="Cadastre o seu negócio"
      subtitle="Leva menos de 2 minutos. Esses dados são da sua conta Maaxis e aparecem também em outros sistemas da Maaxis."
    >
      <AuthBody>
        <AuthForm onSubmit={onSubmit}>
          <AuthFieldGroup>
            <AuthLabel htmlFor="biz_name">Como se chama o seu negócio?</AuthLabel>
            <AuthInput
              id="biz_name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Pastelaria do Zé"
              autoFocus
            />
          </AuthFieldGroup>
          <AuthFieldGroup>
            <AuthLabel htmlFor="biz_whatsapp">Qual é o WhatsApp do negócio?</AuthLabel>
            <AuthHint>É o número que os clientes usam para falar com você.</AuthHint>
            <AuthInput
              id="biz_whatsapp"
              inputMode="tel"
              value={whatsapp}
              onChange={(event) => setWhatsapp(event.target.value)}
              placeholder="(62) 9 9999-9999"
            />
          </AuthFieldGroup>
          <AuthFieldGroup>
            <AuthLabel htmlFor="biz_city">Cidade (opcional)</AuthLabel>
            <AuthInput
              id="biz_city"
              value={city}
              onChange={(event) => setCity(event.target.value)}
            />
          </AuthFieldGroup>
          <AuthFieldGroup>
            <AuthLabel htmlFor="biz_document">CPF ou CNPJ (opcional)</AuthLabel>
            <AuthHint>
              Você pode informar depois. Aceitamos CNPJ novo, inclusive com letras.
            </AuthHint>
            <AuthSelect
              aria-label="Tipo de documento"
              value={documentType}
              onChange={(event) => setDocumentType(event.target.value as DocumentKind)}
            >
              <option value="CPF">CPF</option>
              <option value="CNPJ">CNPJ</option>
            </AuthSelect>
            <AuthInput
              id="biz_document"
              value={document}
              onChange={(event) => setDocument(event.target.value)}
              placeholder="Somente números ou letras"
            />
          </AuthFieldGroup>
          <AuthActions>
            <AuthButton type="submit" disabled={saving}>
              {saving ? "Cadastrando..." : "Cadastrar meu negócio"}
            </AuthButton>
            {onBack ? (
              <AuthButton type="button" variant="ghost" onClick={onBack}>
                Voltar
              </AuthButton>
            ) : (
              <AuthButton type="button" variant="ghost" onClick={() => void logout()}>
                Sair da conta
              </AuthButton>
            )}
          </AuthActions>
        </AuthForm>
      </AuthBody>
    </AuthCard>
  );
}

/** Sem nenhuma empresa na conta. */
export function CreateBusinessScreen() {
  return <CreateBusinessForm />;
}

/** Empresa que já está na conta Maaxis, mas sem o MostraAi: "Ativar o MostraAi para {empresa}". */
export function ActivateScreen() {
  const { pendingActivation, refresh, logout } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  if (creating) return <CreateBusinessForm onBack={() => setCreating(false)} />;

  const activate = async (orgId: string) => {
    setBusy(orgId);
    try {
      await organizationService.activate(orgId);
      selectOrganization(orgId);
      await refresh();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AuthCard
      title="Ative o MostraAi"
      subtitle="Você já tem um negócio na sua conta Maaxis. Com um toque, o cardápio fica pronto para ele."
    >
      <AuthBody>
        <AuthActions>
          {pendingActivation.map((item) => (
            <AuthButton
              key={item.organization.id}
              disabled={busy !== null}
              onClick={() => void activate(item.organization.id)}
            >
              {busy === item.organization.id
                ? "Ativando..."
                : `Ativar o MostraAi para ${item.organization.name}`}
            </AuthButton>
          ))}
          <AuthButton variant="secondary" onClick={() => setCreating(true)}>
            Cadastrar outro negócio
          </AuthButton>
          <AuthButton variant="ghost" onClick={() => void logout()}>
            Sair
          </AuthButton>
        </AuthActions>
      </AuthBody>
    </AuthCard>
  );
}

/** Assistente "O que você vende?": a loja só aparece para os clientes depois dele. */
export function SetupWizardScreen() {
  const { currentOrg, refresh, logout } = useAuth();
  const [offering, setOffering] = useState<OfferingType | null>(null);
  const [consumption, setConsumption] = useState<"YES" | "NO" | null>(null);
  const [saving, setSaving] = useState(false);

  const needsConsumption = offering === "PRODUCT" || offering === "BOTH";

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!offering) {
      toast.error("Escolha o que você vende.");
      return;
    }
    if (needsConsumption && !consumption) {
      toast.error("Informe se os seus produtos são de consumo.");
      return;
    }
    setSaving(true);
    try {
      await producerService.updateStore({
        offeringType: offering,
        ...(needsConsumption ? { isConsumption: consumption === "YES" } : {}),
      });
      await refresh();
      toast.success("Tudo pronto! Agora é só montar o seu cardápio.");
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthCard
      step="Último passo"
      title="O que você vende?"
      subtitle={`Assim montamos ${currentOrg?.organization.name ?? "o seu negócio"} do jeito certo. Você pode mudar depois.`}
    >
      <AuthForm onSubmit={onSubmit}>
        <AuthFieldGroup>
          <OptionGrid>
            {OFFERING_OPTIONS.map((option) => (
              <OptionButton
                key={option.value}
                type="button"
                selected={offering === option.value}
                onClick={() => {
                  setOffering(option.value);
                  if (option.value === "SERVICE") setConsumption(null);
                }}
              >
                <OptionLabel>{option.label}</OptionLabel>
                <OptionHint>{option.hint}</OptionHint>
              </OptionButton>
            ))}
          </OptionGrid>
        </AuthFieldGroup>
        {needsConsumption ? (
          <AuthFieldGroup>
            <AuthLabel>Seus produtos são de consumo?</AuthLabel>
            <AuthHint>Comida e bebida contam como consumo.</AuthHint>
            <OptionGrid>
              {CONSUMPTION_OPTIONS.map((option) => (
                <OptionButton
                  key={option.value}
                  type="button"
                  selected={consumption === option.value}
                  onClick={() => setConsumption(option.value)}
                >
                  <OptionLabel>{option.label}</OptionLabel>
                  <OptionHint>{option.hint}</OptionHint>
                </OptionButton>
              ))}
            </OptionGrid>
          </AuthFieldGroup>
        ) : null}
        <AuthActions>
          <AuthButton type="submit" disabled={saving}>
            {saving ? "Salvando..." : "Concluir"}
          </AuthButton>
          <AuthButton type="button" variant="ghost" onClick={() => void logout()}>
            Sair
          </AuthButton>
        </AuthActions>
      </AuthForm>
    </AuthCard>
  );
}
