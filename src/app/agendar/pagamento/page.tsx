import type { Metadata } from "next";
import { SiteFrame } from "@/components/site/site-frame";
import { PagamentoClient } from "./pagamento-client";

export const metadata: Metadata = {
  title: "Pagamento — Gabi Barros Nails",
  description: "Simulação de pagamento Pix para reservar um horário na Gabi Barros Nails.",
};

export default function PagamentoPage() {
  return (
    <SiteFrame booking>
      <PagamentoClient />
    </SiteFrame>
  );
}
