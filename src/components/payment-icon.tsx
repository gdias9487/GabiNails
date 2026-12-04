import { CircleCheck, CircleX, Clock, UserRoundX, type LucideIcon } from "lucide-react";
import type { AppointmentStatus } from "@/types";
import { cn } from "@/lib/utils";

type Mark = {
  Icon: LucideIcon;
  label: "Pago" | "Pendente" | "Cancelado" | "Ausente";
  chip: string;
};

export function paymentMark(status: AppointmentStatus): Mark {
  switch (status) {
    case "confirmed":
    case "completed":
      return {
        Icon: CircleCheck,
        label: "Pago",
        chip: "bg-[#AFC8A4] text-[#3A2321]",
      };
    case "cancelled":
      return {
        Icon: CircleX,
        label: "Cancelado",
        chip: "bg-[#D98C8C] text-[#3A2321]",
      };
    case "no_show":
      return {
        Icon: UserRoundX,
        label: "Ausente",
        chip: "bg-[#B9A7B0] text-[#3A2321]",
      };
    default:
      return {
        Icon: Clock,
        label: "Pendente",
        chip: "bg-[#E7C27A] text-[#3A2321]",
      };
  }
}

export function PaymentIcon({
  status,
  chip = false,
  className,
}: {
  status: AppointmentStatus;
  chip?: boolean;
  className?: string;
}) {
  const mark = paymentMark(status);
  const Icon = mark.Icon;
  if (chip) {
    return (
      <span
        className={cn(
          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
          mark.chip,
        )}
        title={mark.label}
        aria-label={mark.label}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden />
      </span>
    );
  }
  return (
    <Icon
      className={cn("h-3.5 w-3.5 shrink-0", className)}
      aria-hidden
    />
  );
}
