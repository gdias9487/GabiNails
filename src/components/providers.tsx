"use client";

import { Toaster } from "sonner";
import { AuthProvider } from "@/hooks/use-auth";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      {children}
      <Toaster
        position="top-center"
        richColors
        closeButton
        toastOptions={{
          className: "rounded-xl border border-[var(--color-border)]",
        }}
      />
    </AuthProvider>
  );
}
