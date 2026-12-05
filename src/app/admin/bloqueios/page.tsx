"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addMonths, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AlignLeft, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/hooks/use-app-data";
import { dataStore } from "@/lib/repositories/data-store";
import { frequencyPhrase, localDateKey, recurrenceSummary } from "@/lib/recurrence";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { formatDateShort, formatDateTime, formatTime } from "@/lib/formatters";
import { generateId } from "@/lib/utils";
import { blockFormSchema, type BlockFormValues } from "@/schemas";
import { EmptyState } from "@/components/ui-states";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";
import type { BlockedPeriod, BlockFrequency } from "@/types";

const REASONS = [
  "Horário de almoço",
  "Compromisso pessoal",
  "Folga",
  "Férias",
  "Manutenção",
  "Horário reservado externamente",
];

function blankBlock(today = localDateKey(new Date())): BlockFormValues {
  return {
    startDate: today,
    startTime: "09:00",
    endDate: today,
    endTime: "10:00",
    reason: "",
    notes: "",
    repeat: false,
    forever: false,
    allDay: false,
    frequency: "weekly",
    untilDate: localDateKey(addMonths(new Date(`${today}T12:00:00`), 3)),
  };
}

function civilLabel(dateKey: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return "Escolher data";
  const [year, month, day] = dateKey.split("-").map(Number);
  const text = format(new Date(year, month - 1, day), "EEEE, d 'de' MMMM", { locale: ptBR });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function weekdayOf(dateKey: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return new Date().getDay();
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day).getDay();
}

function nextDateKey(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return localDateKey(new Date(year, month - 1, day + 1));
}

function RepeatItem({ active, onSelect, children }: { active: boolean; onSelect: () => void; children: ReactNode }) {
  return (
    <DropdownMenuItem
      onSelect={onSelect}
      className={cn("gap-2 py-2.5", active && "bg-[var(--color-card)] font-medium")}
    >
      <span
        className={cn(
          "grid h-4 w-4 shrink-0 place-items-center rounded-full border",
          active
            ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground)]"
            : "border-[var(--color-border)]",
        )}
        aria-hidden
      >
        {active ? <Check className="h-3 w-3" /> : null}
      </span>
      <span>{children}</span>
    </DropdownMenuItem>
  );
}

const chipClass =
  "relative inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-inset)] px-2.5 py-1.5 text-sm font-medium text-[var(--color-foreground)] hover:border-[var(--color-primary)]";

function ToggleChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        chipClass,
        pressed && "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground)]",
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function allDayLabel(block: BlockedPeriod) {
  const start = formatDateShort(block.startAt);
  const last = new Date(block.endAt);
  last.setDate(last.getDate() - 1);
  const end = formatDateShort(last);
  if (start === end) return `${start} · Dia inteiro`;
  return `${start} → ${end} · Dia inteiro`;
}

function Picker({
  id,
  type,
  label,
  registration,
}: {
  id: string;
  type: "date" | "time";
  label: string;
  registration: ComponentProps<"input">;
}) {
  return (
    <label htmlFor={id} className={chipClass}>
      <span className="pointer-events-none whitespace-nowrap">{label}</span>
      <ChevronDown className="pointer-events-none h-3.5 w-3.5 text-[var(--color-muted-foreground)]" aria-hidden />
      <input id={id} type={type} className="absolute inset-0 cursor-pointer opacity-0" {...registration} />
    </label>
  );
}

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

function DateChip({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => parseKey(value));
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setCursor(parseKey(value));
    const close = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open, value]);

  function toggle() {
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect) {
      const width = 280;
      const height = 320;
      const left = Math.min(rect.left, window.innerWidth - width - 12);
      const below = rect.bottom + 8;
      const top = below + height > window.innerHeight ? Math.max(8, rect.top - height - 8) : below;
      setPosition({ top, left: Math.max(8, left) });
    }
    setOpen((current) => !current);
  }

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const count = new Date(year, month + 1, 0).getDate();
  const startPad = new Date(year, month, 1).getDay();
  const monthLabel = format(cursor, "MMMM yyyy", { locale: ptBR });

  return (
    <div className="relative" ref={rootRef}>
      <button type="button" className={chipClass} aria-expanded={open} onClick={toggle}>
        <span className="whitespace-nowrap">{label}</span>
        <ChevronDown className="h-3.5 w-3.5 text-[var(--color-muted-foreground)]" aria-hidden />
      </button>
      {open
        ? createPortal(
        <div
          ref={panelRef}
          className="pointer-events-auto fixed z-[80] w-[280px] rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-3 text-[var(--color-foreground)] shadow-lg"
          style={{ top: position.top, left: position.left }}
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--color-inset)]"
              aria-label="Mês anterior"
              onClick={() => setCursor(new Date(year, month - 1, 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <p className="text-sm font-medium capitalize">{monthLabel}</p>
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-lg hover:bg-[var(--color-inset)]"
              aria-label="Próximo mês"
              onClick={() => setCursor(new Date(year, month + 1, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-[var(--color-muted-foreground)]">
            {WEEKDAYS.map((day, index) => (
              <span key={`${day}-${index}`} className="py-1">
                {day}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: startPad }, (_, index) => (
              <span key={`blank-${index}`} />
            ))}
            {Array.from({ length: count }, (_, index) => {
              const day = index + 1;
              const key = localDateKey(new Date(year, month, day));
              const selected = key === value;
              return (
                <button
                  key={key}
                  type="button"
                  className={cn(
                    "grid h-8 w-8 place-items-center rounded-full text-sm",
                    selected
                      ? "bg-[var(--color-primary)] text-[var(--color-primary-foreground)]"
                      : "hover:bg-[var(--color-inset)]",
                  )}
                  onClick={() => {
                    onChange(key);
                    setOpen(false);
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function parseKey(dateKey: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return new Date();
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export default function BloqueiosPage() {
  const data = useAppData();
  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const form = useForm<BlockFormValues>({
    resolver: zodResolver(blockFormSchema),
    defaultValues: blankBlock(),
  });
  const repeat = form.watch("repeat");
  const frequency = form.watch("frequency");
  const startDate = form.watch("startDate");
  const endDate = form.watch("endDate");
  const startTime = form.watch("startTime");
  const endTime = form.watch("endTime");
  const untilDate = form.watch("untilDate");
  const allDay = form.watch("allDay");
  const forever = form.watch("forever");
  const spansDays = !repeat && Boolean(endDate) && endDate !== startDate;
  const repeatLabel = repeat ? frequencyPhrase(frequency, weekdayOf(startDate)) : "Não se repete";

  function chooseRepeat(next: "none" | BlockFrequency) {
    if (next === "none") {
      form.setValue("repeat", false, { shouldValidate: true });
      form.setValue("endDate", form.getValues("startDate"));
      return;
    }
    form.setValue("repeat", true, { shouldValidate: true });
    form.setValue("frequency", next, { shouldValidate: true });
    form.setValue("endDate", form.getValues("startDate"));
  }

  const blocks = [...data.blockedPeriods].sort(
    (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
  );

  const onSubmit = async (values: BlockFormValues) => {
    const endKey = values.allDay
      ? nextDateKey(values.repeat ? values.startDate : values.endDate || values.startDate)
      : values.repeat
        ? values.startDate
        : values.endDate;
    const block: BlockedPeriod = {
      id: generateId("blk"),
      startAt: new Date(`${values.startDate}T${values.allDay ? "00:00" : values.startTime}:00`).toISOString(),
      endAt: new Date(`${endKey}T${values.allDay ? "00:00" : values.endTime}:00`).toISOString(),
      reason: values.reason,
      notes: values.notes || undefined,
      allDay: values.allDay || undefined,
      recurrence: values.repeat
        ? {
            frequency: values.frequency,
            ...(values.forever || !values.untilDate ? {} : { until: values.untilDate }),
          }
        : undefined,
    };
    try {
      await dataStore.saveBlockedPeriod(block);
      toast.success(block.recurrence ? "Bloqueio recorrente criado" : "Bloqueio criado");
      setOpen(false);
      form.reset(blankBlock());
    } catch (error) {
      toast.error(error instanceof Error && error.message.startsWith("Google Agenda") ? error.message : "Não consegui salvar o bloqueio no banco.");
    }
  };

  const deleting = blocks.find((block) => block.id === deleteId);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-medium">Bloqueios</h1>
          <p className="text-sm text-[var(--color-muted-foreground)]">
            Impedem novos agendamentos. Pode ser um horário, o dia inteiro, ou a mesma folga toda semana — inclusive para sempre. Com a agenda do Google ligada, o bloqueio aparece lá também.
          </p>
        </div>
        <Button
          onClick={() => {
            form.reset(blankBlock());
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
                  {b.allDay
                    ? b.recurrence
                      ? "Dia inteiro"
                      : allDayLabel(b)
                    : b.recurrence
                      ? `${formatTime(b.startAt)} → ${formatTime(b.endAt)}`
                      : `${formatDateTime(b.startAt)} → ${formatDateTime(b.endAt)}`}
                </p>
                {b.recurrence ? (
                  <p className="text-sm text-[var(--color-muted-foreground)]">
                    {recurrenceSummary(b)}
                  </p>
                ) : null}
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
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="sr-only">Novo bloqueio</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="block-composer space-y-5">
            <div>
              <input
                id="reason"
                type="text"
                list="block-reasons"
                placeholder="Adicionar título"
                className="block-title w-full bg-transparent font-display text-2xl text-[var(--color-foreground)] outline-none placeholder:text-[var(--color-muted-foreground)]"
                {...form.register("reason")}
              />
              <datalist id="block-reasons">
                {REASONS.map((reason) => (
                  <option key={reason} value={reason} />
                ))}
              </datalist>
              {form.formState.errors.reason ? (
                <p className="mt-1 text-xs text-[var(--color-primary)]">{form.formState.errors.reason.message}</p>
              ) : null}
            </div>

            <div className="flex gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-muted-foreground)]" aria-hidden />
              <div className="min-w-0">
                <input type="hidden" {...form.register("startDate")} />
                <input type="hidden" {...form.register("endDate")} />
                <input type="hidden" {...form.register("untilDate")} />
                <div className="flex flex-wrap items-center gap-x-1 gap-y-1 text-[15px]">
                  <DateChip
                    label={civilLabel(startDate)}
                    value={startDate}
                    onChange={(next) => {
                      const currentEnd = form.getValues("endDate");
                      const currentStart = form.getValues("startDate");
                      form.setValue("startDate", next, { shouldValidate: true });
                      if (repeat || currentEnd === currentStart) form.setValue("endDate", next);
                    }}
                  />
                  {spansDays ? (
                    <>
                      <span aria-hidden>–</span>
                      <DateChip
                        label={civilLabel(endDate ?? "")}
                        value={endDate ?? ""}
                        onChange={(next) => form.setValue("endDate", next, { shouldValidate: true })}
                      />
                    </>
                  ) : null}
                  {allDay ? <span className="text-sm text-[var(--color-muted-foreground)]">o dia todo</span> : null}
                  <span className={allDay ? "hidden" : "contents"}>
                    <Picker id="startTime" type="time" label={startTime || "00:00"} registration={form.register("startTime")} />
                    <span aria-hidden>–</span>
                    <Picker id="endTime" type="time" label={endTime || "00:00"} registration={form.register("endTime")} />
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[var(--color-muted-foreground)]">
                  <ToggleChip pressed={allDay} onClick={() => form.setValue("allDay", !allDay, { shouldValidate: true })}>
                    Dia inteiro
                  </ToggleChip>
                  <span>Recife</span>
                  <DropdownMenu>
                    <DropdownMenuTrigger className={chipClass}>
                      {repeatLabel}
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--color-muted-foreground)]" aria-hidden />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="min-w-72 p-1.5">
                      <RepeatItem active={!repeat} onSelect={() => chooseRepeat("none")}>
                        Não se repete
                      </RepeatItem>
                      <RepeatItem active={repeat && frequency === "daily"} onSelect={() => chooseRepeat("daily")}>
                        Diariamente
                      </RepeatItem>
                      <RepeatItem active={repeat && frequency === "weekly"} onSelect={() => chooseRepeat("weekly")}>
                        {frequencyPhrase("weekly", weekdayOf(startDate))}
                      </RepeatItem>
                      <RepeatItem active={repeat && frequency === "weekdays"} onSelect={() => chooseRepeat("weekdays")}>
                        Todos os dias da semana (segunda a sexta)
                      </RepeatItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  {!repeat && !spansDays ? (
                    <button
                      type="button"
                      className={chipClass}
                      onClick={() => form.setValue("endDate", nextDateKey(startDate))}
                    >
                      Vários dias
                    </button>
                  ) : null}
                </div>
                {repeat ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-[var(--color-muted-foreground)]">Termina</span>
                    <ToggleChip pressed={forever} onClick={() => form.setValue("forever", true, { shouldValidate: true })}>
                      Sempre
                    </ToggleChip>
                    <ToggleChip pressed={!forever} onClick={() => form.setValue("forever", false, { shouldValidate: true })}>
                      Em uma data
                    </ToggleChip>
                    {forever ? null : (
                      <DateChip
                        label={civilLabel(untilDate ?? "")}
                        value={untilDate ?? ""}
                        onChange={(next) => form.setValue("untilDate", next, { shouldValidate: true })}
                      />
                    )}
                  </div>
                ) : null}
                {form.formState.errors.startDate ? (
                  <p className="mt-1 text-xs text-[var(--color-primary)]">{form.formState.errors.startDate.message}</p>
                ) : null}
                {form.formState.errors.endDate ? (
                  <p className="mt-1 text-xs text-[var(--color-primary)]">{form.formState.errors.endDate.message}</p>
                ) : null}
                {form.formState.errors.endTime ? (
                  <p className="mt-1 text-xs text-[var(--color-primary)]">{form.formState.errors.endTime.message}</p>
                ) : null}
                {form.formState.errors.untilDate ? (
                  <p className="mt-1 text-xs text-[var(--color-primary)]">{form.formState.errors.untilDate.message}</p>
                ) : null}
              </div>
            </div>

            <div className="flex gap-3">
              <AlignLeft className="mt-2 h-5 w-5 shrink-0 text-[var(--color-muted-foreground)]" aria-hidden />
              <Textarea id="notes" placeholder="Adicionar descrição" rows={2} className="min-h-0 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0" {...form.register("notes")} />
            </div>

            <div className="flex justify-end">
              <Button type="submit">Salvar</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteId)} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deleting?.recurrence ? "Excluir esta série?" : "Excluir bloqueio?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.recurrence
                ? "Todos os horários repetidos voltam a ficar disponíveis e a série sai da agenda do Google."
                : "O intervalo volta a ficar disponível e o evento sai da agenda do Google."}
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
