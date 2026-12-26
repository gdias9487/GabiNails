"use client";

import { useEffect, useSyncExternalStore } from "react";
import { dataStore } from "@/lib/repositories/data-store";
import { defaultSettings } from "@/data/seed";
import type { AppData } from "@/types";

function subscribe(callback: () => void) {
  return dataStore.subscribe(callback);
}

function getSnapshot(): AppData {
  return dataStore.getSnapshot();
}

const serverSnapshot: AppData = {
  version: 1,
  categories: [],
  services: [],
  options: [],
  customers: [],
  appointments: [],
  blockedPeriods: [],
  settings: defaultSettings,
  initializedAt: "",
};

function getServerSnapshot(): AppData {
  return serverSnapshot;
}

export function useAppData(): AppData {
  useEffect(() => {
    dataStore.startPull();
  }, []);
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
