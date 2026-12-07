import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FieldGroup, FieldLabel, Input } from "@/components/ui/Input";
import { ProducerShell } from "@/components/producer/ProducerShell";
import { PlanLimitNotice } from "@/components/producer/PlanLimitNotice";
import {
  ProducerCard,
  ProducerGrid,
  ProducerMuted,
  ProducerPageHero,
  ProducerSectionTitle,
  ProducerStack,
} from "@/components/producer/ProducerUI";
import { useAuth } from "@/contexts/AuthContext";
import {
  useInviteTeamMemberMutation,
  useProducerTeamQuery,
  useRemoveTeamMemberMutation,
  useUpdateTeamMemberMutation,
} from "@/hooks/useProducerTeam";
import { usePlanLimit } from "@/hooks/usePlanLimit";
import { inviteWhatsappHref, validateInvite } from "@/lib/team";
import type { InviteResult, TeamInvitation, TeamMember } from "@/types/producer";
import { parseApiMessage } from "@/utils/apiMessage";
import { formatServiceFee, parseServiceFee } from "@/utils/serviceFee";

const cardBox = {
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 12,
  padding: 12,
  backgroundColor: "#212125",
  display: "grid",
  gap: 6,
} as const;

function ServiceFeeEditor({ member }: { member: TeamMember }) {
  const update = useUpdateTeamMemberMutation();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const isSet = member.serviceFeePercent !== null;

  const save = async () => {
    const fee = parseServiceFee(value);
    if (fee.error !== null) {
      toast.error(fee.error);
      return;
    }
    try {
      await update.mutateAsync({ userId: member.userId, serviceFeePercent: fee.value });
      toast.success("Taxa de serviço atualizada.");
      setEditing(false);
    } catch (err) {
      toast.error(parseApiMessage(err));
    }
  };

  if (!editing) {
    return (
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <ProducerMuted style={isSet ? undefined : { color: "#EF3E41", fontWeight: 600 }}>
          {isSet
            ? `Taxa de serviço: ${formatServiceFee(member.serviceFeePercent ?? 0)}`
            : "Taxa de serviço não definida: essa pessoa ainda não consegue abrir comanda."}
        </ProducerMuted>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setValue(isSet ? String(member.serviceFeePercent).replace(".", ",") : "");
            setEditing(true);
          }}
        >
          {isSet ? "Alterar taxa" : "Definir taxa"}
        </Button>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <Input
        aria-label="Taxa de serviço (%)"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Ex.: 10"
        style={{ maxWidth: 120 }}
        autoFocus
      />
      <Button size="sm" onClick={save} disabled={update.isPending}>
        {update.isPending ? "Salvando..." : "Salvar"}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
        Cancelar
      </Button>
    </div>
  );
}

function MemberCard({
  member,
  onRemove,
  portalUrl,
}: {
  member: TeamMember;
  onRemove: (member: TeamMember) => void;
  portalUrl: string | null;
}) {
  const isPartner = member.appRole === "partner";
  const display = member.name ?? member.email ?? "Sem nome";
  return (
    <article style={cardBox}>
      <strong>{display}</strong>
      {member.email ? <ProducerMuted>{member.email}</ProducerMuted> : null}
      {member.label ? <ProducerMuted>Função: {member.label}</ProducerMuted> : null}
      {isPartner ? (
        <>
          <ServiceFeeEditor member={member} />
          <div>
            <Button size="sm" variant="secondary" onClick={() => onRemove(member)}>
              Tirar da equipe
            </Button>
          </div>
        </>
      ) : (
        <ProducerMuted>
          {member.role === "OWNER" ? "Dono do negócio" : "Administrador"}.{" "}
          {portalUrl ? (
            <a
              href={portalUrl}
              target="_blank"
              rel="noreferrer"
              style={{ textDecoration: "underline" }}
            >
              Gerenciar na sua conta Maaxis
            </a>
          ) : (
            "Gerenciado na sua conta Maaxis."
          )}
        </ProducerMuted>
      )}
    </article>
  );
}

function InvitationCard({ invitation }: { invitation: TeamInvitation }) {
  const where = invitation.email ?? invitation.phone ?? "Convite";
  return (
    <article style={cardBox}>
      <strong>{where}</strong>
      <ProducerMuted>
        Função: {invitation.label} · Aguardando a pessoa aceitar (vale até{" "}
        {new Date(invitation.expiresAt).toLocaleDateString("pt-BR")})
      </ProducerMuted>
    </article>
  );
}

export function ProducerTeamPage() {
  const { currentOrg, portalUrl } = useAuth();
  const teamQuery = useProducerTeamQuery();
  const invite = useInviteTeamMemberMutation();
  const removeMember = useRemoveTeamMemberMutation();
  const planLimit = usePlanLimit();

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [label, setLabel] = useState("");
  const [serviceFee, setServiceFee] = useState("");
  // Último convite criado por WhatsApp: o link só existe nesta resposta.
  const [lastInvite, setLastInvite] = useState<{ result: InviteResult; phone: string } | null>(
    null,
  );

  const businessName = currentOrg?.organization.name ?? "Nosso negócio";

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const checked = validateInvite({ email, phone, label, serviceFee });
    if (!checked.ok) {
      toast.error(checked.error);
      return;
    }
    try {
      const result = await invite.mutateAsync(checked.dto);
      planLimit.clear();
      toast.success("Convite criado.");
      setLastInvite(checked.dto.phone ? { result, phone: checked.dto.phone } : null);
      setEmail("");
      setPhone("");
      setLabel("");
      setServiceFee("");
    } catch (err) {
      if (!planLimit.handle(err)) toast.error(parseApiMessage(err));
    }
  };

  const onRemove = async (member: TeamMember) => {
    const name = member.name ?? member.email ?? "essa pessoa";
    if (!window.confirm(`Tirar ${name} da equipe?`)) return;
    try {
      await removeMember.mutateAsync(member.userId);
      toast.success("Pessoa removida da equipe.");
    } catch (err) {
      toast.error(parseApiMessage(err));
    }
  };

  const onCopy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copiado.");
    } catch {
      window.prompt("Copie o link do convite:", link);
    }
  };

  const members = teamQuery.data?.members ?? [];
  const invitations = teamQuery.data?.pendingInvitations ?? [];

  return (
    <ProducerShell>
      <ProducerStack>
        {planLimit.limit ? (
          <PlanLimitNotice limit={planLimit.limit} onDismiss={planLimit.clear} />
        ) : null}
        <ProducerCard>
          <ProducerPageHero
            stepLabel="Operação"
            title="Equipe"
            subtitle="Convide garçom, cozinha e balcão pelo e-mail ou WhatsApp. Depois, diga quais mesas cada um atende."
          />
        </ProducerCard>

        <ProducerGrid>
          <ProducerCard>
            <ProducerSectionTitle>Sua equipe</ProducerSectionTitle>
            {teamQuery.isPending ? (
              <ProducerMuted>Carregando...</ProducerMuted>
            ) : members.length === 0 ? (
              <ProducerMuted>Ninguém na equipe ainda. Faça um convite ao lado.</ProducerMuted>
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {members.map((member) => (
                  <MemberCard
                    key={member.userId}
                    member={member}
                    onRemove={onRemove}
                    portalUrl={portalUrl}
                  />
                ))}
              </div>
            )}

            {invitations.length > 0 ? (
              <>
                <ProducerSectionTitle style={{ marginTop: 20 }}>
                  Convites enviados
                </ProducerSectionTitle>
                <div style={{ display: "grid", gap: 10 }}>
                  {invitations.map((invitation) => (
                    <InvitationCard key={invitation.id} invitation={invitation} />
                  ))}
                </div>
              </>
            ) : null}
          </ProducerCard>

          <ProducerCard>
            <ProducerSectionTitle>Convidar</ProducerSectionTitle>
            <ProducerMuted>
              A pessoa recebe o convite, entra com a conta Maaxis dela (ou cria uma na hora) e já
              passa a fazer parte da equipe.
            </ProducerMuted>

            {lastInvite ? (
              <div style={{ ...cardBox, marginTop: 16 }}>
                <strong>Convite criado</strong>
                <ProducerMuted>Mande o convite pelo WhatsApp para a pessoa aceitar.</ProducerMuted>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <a
                    href={inviteWhatsappHref(
                      lastInvite.phone,
                      lastInvite.result.inviteUrl,
                      businessName,
                    )}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button size="sm">
                      <MessageCircle size={14} />
                      Enviar pelo WhatsApp
                    </Button>
                  </a>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void onCopy(lastInvite.result.inviteUrl)}
                  >
                    Copiar link
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setLastInvite(null)}>
                    Fechar
                  </Button>
                </div>
              </div>
            ) : null}

            <form onSubmit={onSubmit} style={{ marginTop: 16 }}>
              <FieldGroup>
                <FieldLabel htmlFor="team_email">E-mail</FieldLabel>
                <Input
                  id="team_email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="pessoa@email.com"
                />
              </FieldGroup>
              <FieldGroup>
                <FieldLabel htmlFor="team_phone">ou WhatsApp</FieldLabel>
                <Input
                  id="team_phone"
                  inputMode="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="(62) 9 9999-9999"
                />
                <ProducerMuted>Preencha pelo menos um dos dois.</ProducerMuted>
              </FieldGroup>
              <FieldGroup>
                <FieldLabel htmlFor="team_role">Função</FieldLabel>
                <Input
                  id="team_role"
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder="Ex.: Garçom, Cozinha, Balcão"
                />
              </FieldGroup>
              <FieldGroup>
                <FieldLabel htmlFor="team_fee">Taxa de serviço (%), se houver</FieldLabel>
                <Input
                  id="team_fee"
                  value={serviceFee}
                  onChange={(event) => setServiceFee(event.target.value)}
                  placeholder="Ex.: 10 (use 0 se não houver taxa)"
                />
                <ProducerMuted>
                  Percentual que essa pessoa recebe sobre as contas que abrir. Pode ficar para
                  depois, mas sem a taxa ela não abre comanda.
                </ProducerMuted>
              </FieldGroup>
              <Button type="submit" disabled={invite.isPending}>
                {invite.isPending ? "Enviando..." : "Enviar convite"}
              </Button>
            </form>
          </ProducerCard>
        </ProducerGrid>
      </ProducerStack>
    </ProducerShell>
  );
}
