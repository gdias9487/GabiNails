"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { changeAdminPassword } from "@/lib/admin-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AccessSettings() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);

  function close() {
    setOpen(false);
    setCurrent("");
    setNext("");
    setConfirm("");
  }

  async function save() {
    setPending(true);
    try {
      const result = await changeAdminPassword(current, next, confirm);
      if (result.ok) {
        toast.success("Senha alterada.");
        close();
        return;
      }
      toast.error(result.error);
    } catch {
      toast.error("Não consegui alterar a senha.");
    } finally {
      setPending(false);
    }
  }

  if (!open) {
    return (
      <div className="max-w-xl space-y-3">
        <p className="text-sm text-[var(--color-muted-foreground)]">
          Esta senha abre o painel. A confirmação dos horários continua automática quando o sinal entra.
        </p>
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          <Pencil className="h-3.5 w-3.5" />
          Alterar senha
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-xl space-y-3 rounded-xl border border-[var(--color-border)] p-4">
      <p className="text-sm font-medium">Alterar senha</p>
      <div className="space-y-2">
        <Label htmlFor="current-password">Senha atual</Label>
        <Input
          id="current-password"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
          autoFocus
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="next-password">Nova senha</Label>
        <Input
          id="next-password"
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(event) => setNext(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm-password">Confirmar nova senha</Label>
        <Input
          id="confirm-password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={pending} onClick={() => void save()}>
          Salvar senha
        </Button>
        <Button type="button" variant="outline" onClick={close}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
