"use client";

import { useMemo } from "react";
import { dataStore } from "@/lib/repositories/data-store";
import { calculateDeposit, calculateRemaining } from "@/lib/utils";
import type { Service, ServiceOption } from "@/types";
import { useAppData } from "@/hooks/use-app-data";

export function usePricing(
  serviceId: string | null,
  optionIds: string[]
): {
  service: Service | undefined;
  options: ServiceOption[];
  durationMinutes: number;
  totalPrice: number;
  depositAmount: number;
  remainingAmount: number;
} {
  const data = useAppData();

  return useMemo(() => {
    const service = data.services.find((s) => s.id === serviceId);
    const options = data.options.filter((o) => optionIds.includes(o.id));
    const durationMinutes =
      (service?.durationMinutes ?? 0) +
      options.reduce((sum, o) => sum + o.durationAdjustmentMinutes, 0);
    const quoted = Boolean(service?.priceOnRequest);
    const totalPrice = quoted
      ? 0
      : (service?.price ?? 0) + options.reduce((sum, o) => sum + o.priceAdjustment, 0);
    const depositAmount = quoted
      ? data.settings.depositAmount
      : calculateDeposit(totalPrice, data.settings.depositAmount);
    const remainingAmount = calculateRemaining(
      totalPrice,
      data.settings.depositAmount
    );

    return {
      service,
      options,
      durationMinutes,
      totalPrice,
      depositAmount,
      remainingAmount,
    };
  }, [data.services, data.options, data.settings.depositAmount, serviceId, optionIds]);
}

export function useHydrated() {
  // After first client render, store is ready
  return typeof window !== "undefined";
}

// Re-export for convenience
export { dataStore };
