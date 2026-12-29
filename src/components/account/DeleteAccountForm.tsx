import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { FieldError, FieldGroup, FieldLabel, Input } from "@/components/ui/Input";
import { DELETE_CONFIRMATION, isDeletionConfirmed } from "@/lib/account";
import { deleteMyAccount } from "@/services/me.service";

const FAILURE_MESSAGE =
  "Não foi possível excluir agora. Nada foi apagado. Tente de novo em instantes.";

export function DeleteAccountForm({ onDeleted }: { onDeleted: (accountDeleted: boolean) => void }) {
  const [typed, setTyped] = useState("");
  const deletion = useMutation({
    mutationFn: deleteMyAccount,
    onSuccess: ({ accountDeleted }) => onDeleted(accountDeleted),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (isDeletionConfirmed(typed)) deletion.mutate();
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup>
        <FieldLabel htmlFor="delete_confirmation">
          Digite {DELETE_CONFIRMATION} para confirmar
        </FieldLabel>
        <Input
          id="delete_confirmation"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
        />
        {deletion.isError ? <FieldError role="alert">{FAILURE_MESSAGE}</FieldError> : null}
      </FieldGroup>
      <Button type="submit" disabled={!isDeletionConfirmed(typed) || deletion.isPending}>
        {deletion.isPending ? "Excluindo..." : "Excluir minha conta do MostraAi"}
      </Button>
    </form>
  );
}
