"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/hooks/use-app-data";
import { dataStore } from "@/lib/repositories/data-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatDateTime } from "@/lib/formatters";
import { generateId } from "@/lib/utils";
import { blockFormSchema, type BlockFormValues } from "@/schemas";
import { EmptyState } from "@/components/ui-states";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";
import type { BlockedPeriod } from "@/types";

const REASONS = [
  "Horário de almoço",
  "Compromisso pessoal",
  "Folga",
  "Férias",
  "Manutenção",
  "Horário reservado externamente",
];

export default function BloqueiosPage() {
  const data = useAppData();
  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const form = useForm<BlockFormValues>({
    resolver: zodResolver(blockFormSchema),
    defaultValues: {
      startDate: "",
      startTime: "09:00",
      endDate: "",
      endTime: "10:00",
      reason: REASONS[0],
      notes: "",
    },
  });

  const blocks = [...data.blockedPeriods].sort(
    (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
  );

  const onSubmit = async (values: BlockFormValues) => {
    const block: BlockedPeriod = {
      id: generateId("blk"),
      startAt: new Date(`${values.startDate}T${values.startTime}:00`).toISOString(),
      endAt: new Date(`${values.endDate}T${values.endTime}:00`).toISOString(),
      reason: values.reason,
      notes: values.notes || undefined,
    };
    try {
      await dataStore.saveBlockedPeriod(block);
      toast.success("Bloqueio criado");
      setOpen(false);
      form.reset();
    } catch (error) {
      toast.error(error instanceof Error && error.message.startsWith("Google Agenda") ? error.message : "Não consegui salvar o bloqueio no banco.");
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-medium">Bloqueios</h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Impedem novos agendamentos públicos no intervalo. Com a agenda do Google ligada, o bloqueio aparece lá também.
          </p>
        </div>
        <Button
          onClick={() => {
            const today = new Date().toISOString().slice(0, 10);
            form.reset({
              startDate: today,
              startTime: "09:00",
              endDate: today,
              endTime: "10:00",
              reason: REASONS[0],
              notes: "",
            });
            setOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Novo bloqueio
        </Button>
      </div>

      {blocks.length === 0 ? (
        <EmptyState title="Nenhum bloqueio" />
      ) : (
        <ul className="space-y-2">
          {blocks.map((b) => (
            <li
              key={b.id}
              className={cn(
                "flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3",
                BRAND.statusColors.blocked.bg,
                BRAND.statusColors.blocked.border
              )}
            >
              <div>
                <p className={cn("font-medium", BRAND.statusColors.blocked.text)}>
                  {b.reason}
                </p>
                <p className="text-sm text-[var(--color-muted-foreground)]">
                  {formatDateTime(b.startAt)} → {formatDateTime(b.endAt)}
                </p>
                {b.notes && (
                  <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
                    {b.notes}
                  </p>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setDeleteId(b.id)}
                aria-label="Excluir bloqueio"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Novo bloqueio</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="startDate">Data inicial</Label>
                <Input id="startDate" type="date" {...form.register("startDate")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="startTime">Horário inicial</Label>
                <Input id="startTime" type="time" {...form.register("startTime")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endDate">Data final</Label>
                <Input id="endDate" type="date" {...form.register("endDate")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endTime">Horário final</Label>
                <Input id="endTime" type="time" {...form.register("endTime")} />
              </div>
            </div>
            {form.formState.errors.endTime && (
              <p className="text-xs text-[var(--color-primary)]">
                {form.formState.errors.endTime.message}
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="reason">Motivo</Label>
              <select
                id="reason"
                className="flex h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-inset)] px-3 text-sm"
                {...form.register("reason")}
              >
                {REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Observação</Label>
              <Textarea id="notes" {...form.register("notes")} />
            </div>
            <Button type="submit" className="w-full">
              Salvar bloqueio
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteId)} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir bloqueio?</AlertDialogTitle>
            <AlertDialogDescription>
              O intervalo volta a ficar disponível e o evento sai da agenda do Google.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)]"
              onClick={() => {
                if (!deleteId) return;
                const id = deleteId;
                void dataStore.deleteBlockedPeriod(id).then(
                  () => {
                    setDeleteId(null);
                    toast.success("Bloqueio excluído");
                  },
                  (error) =>
                    toast.error(
                      error instanceof Error && error.message.startsWith("Google Agenda")
                        ? error.message
                        : "Não consegui excluir o bloqueio.",
                    ),
                );
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
