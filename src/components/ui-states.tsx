import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

export function LoadingState({ label = "Carregando..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-[var(--color-muted-foreground)]">
      <Loader2 className="h-8 w-8 animate-spin text-[var(--color-primary)]" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--color-border)] bg-white/60 px-6 py-14 text-center">
      <h3 className="text-base font-medium text-[var(--color-foreground)]">{title}</h3>
      {description && (
        <p className="max-w-sm text-sm text-[var(--color-muted-foreground)]">{description}</p>
      )}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Algo deu errado",
  description,
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-6 py-10 text-center">
      <h3 className="text-base font-medium text-red-800">{title}</h3>
      {description && <p className="text-sm text-red-700">{description}</p>}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className={cn(
            "mt-3 rounded-xl bg-red-700 px-4 py-2 text-sm text-white hover:bg-red-800"
          )}
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
}
