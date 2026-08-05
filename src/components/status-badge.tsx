import { BRAND } from "@/lib/brand";
import type { AppointmentStatus } from "@/types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const style = BRAND.statusColors[status];
  return (
    <Badge className={cn(style.bg, style.text, style.border, "gap-1.5")}>
      <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} />
      {style.label}
    </Badge>
  );
}
