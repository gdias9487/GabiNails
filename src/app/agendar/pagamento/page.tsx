import type { Metadata } from "next";
import { SiteFrame } from "@/components/site/site-frame";
import { PagamentoClient } from "./pagamento-client";

export const metadata: Metadata = {
  title: "Pagamento — Gabi Barros Nails",
  description: "Pagamento do sinal para reservar um horário na Gabi Barros Nails.",
};

export default function PagamentoPage() {
  return (
    <SiteFrame booking>
      <PagamentoClient />
    </SiteFrame>
  );
}
