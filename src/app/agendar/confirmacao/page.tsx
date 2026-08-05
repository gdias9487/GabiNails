import { Suspense } from "react";
import ConfirmacaoPage from "./confirmacao-client";
import { LoadingState } from "@/components/ui-states";

export default function Page() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ConfirmacaoPage />
    </Suspense>
  );
}
