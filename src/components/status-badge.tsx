import { BRAND } from "@/lib/brand";
import type { AppointmentStatus } from "@/types";
import { PaymentIcon, paymentMark } from "@/components/payment-icon";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const style = BRAND.statusColors[status];
  return (
    <Badge className={cn(style.bg, style.text, style.border, "gap-1.5")} title={paymentMark(status).label}>
      <PaymentIcon status={status} />
      {style.label}
    </Badge>
  );
}
