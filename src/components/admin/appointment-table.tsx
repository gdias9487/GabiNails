import { format, parseISO } from "date-fns";
import { CircleCheck, CircleMinus, CircleX, Clock, MoreHorizontal, type LucideIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { formatAppointmentAmount, formatTime } from "@/lib/formatters";
import type { AppData, Appointment, AppointmentStatus } from "@/types";

const PILL: Record<AppointmentStatus, { label: string; className: string; Icon: LucideIcon }> = {
  confirmed: { label: "Confirmado", className: "bg-[#AFC8A4] text-[#3A2321]", Icon: CircleCheck },
  completed: { label: "Concluído", className: "bg-[#AFC8A4] text-[#3A2321]", Icon: CircleCheck },
  pending_payment: { label: "Pendente", className: "bg-[#E7C27A] text-[#3A2321]", Icon: Clock },
  expired: { label: "Expirado", className: "bg-[#E7C27A] text-[#3A2321]", Icon: Clock },
  cancelled: { label: "Cancelado", className: "bg-[#D98C8C] text-[#3A2321]", Icon: CircleX },
  no_show: { label: "Ausente", className: "bg-[#C8C2BC] text-[#3A2321]", Icon: CircleMinus },
};

export function AppointmentStatusPill({ status }: { status: AppointmentStatus }) {
  const pill = PILL[status];
  const Icon = pill.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${pill.className}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {pill.label}
    </span>
  );
}

export function AppointmentTable({
  appointments,
  data,
  onOpen,
  onEdit,
  onConfirm,
  showDate = false,
}: {
  appointments: Appointment[];
  data: AppData;
  onOpen?: (appointment: Appointment) => void;
  onEdit?: (appointment: Appointment) => void;
  onConfirm?: (appointment: Appointment) => void;
  showDate?: boolean;
}) {
  return (
    <div className="overflow-x-auto rounded-2xl px-4 py-1">
      <table className="w-full min-w-[680px] border-collapse text-sm">
        <thead>
          <tr className="text-left text-[13px] font-medium text-[#6B5550]">
            <th className="px-2 py-3 font-medium">Horário</th>
            <th className="px-2 py-3 font-medium">Cliente</th>
            <th className="px-2 py-3 font-medium">Serviço</th>
            <th className="px-2 py-3 font-medium">Valor</th>
            <th className="px-2 py-3 font-medium">Status</th>
            {onOpen ? <th className="w-10 px-2 py-3" /> : null}
          </tr>
        </thead>
        <tbody>
          {appointments.map((apt) => {
            const customer = data.customers.find((item) => item.id === apt.customerId);
            const service = data.services.find((item) => item.id === apt.serviceId);
            const when = showDate
              ? `${format(parseISO(apt.startAt), "dd/MM")} · ${formatTime(apt.startAt)} – ${formatTime(apt.endAt)}`
              : `${formatTime(apt.startAt)} – ${formatTime(apt.endAt)}`;
            return (
              <tr key={apt.id} className="border-t border-[#C9AFA2] text-[#3A2321]">
                <td className="whitespace-nowrap px-2 py-4">{when}</td>
                <td className="whitespace-nowrap px-2 py-4 font-medium text-[#3A2321]">
                  {customer?.name ?? "Cliente"}
                </td>
                <td className="px-2 py-4">{service?.name ?? "—"}</td>
                <td className="whitespace-nowrap px-2 py-4">{formatAppointmentAmount(apt.totalPrice, service?.priceOnRequest)}</td>
                <td className="px-2 py-4">
                  <AppointmentStatusPill status={apt.status} />
                </td>
                {onOpen ? (
                  <td className="px-2 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                    {onConfirm && apt.status === "pending_payment" ? (
                      <Button size="sm" onClick={() => onConfirm(apt)}>
                        Confirmar
                      </Button>
                    ) : null}
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        type="button"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B5550] hover:bg-[#F3E7DF]"
                        aria-label={`Ações de ${customer?.name ?? "agendamento"}`}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => onOpen(apt)}>Abrir</DropdownMenuItem>
                        {onEdit ? (
                          <DropdownMenuItem onSelect={() => onEdit(apt)}>Editar</DropdownMenuItem>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    </div>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
