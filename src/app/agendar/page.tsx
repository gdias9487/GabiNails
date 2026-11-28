import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteFrame } from "@/components/site/site-frame";
import { BookingForm } from "./booking-form";

export const metadata: Metadata = {
  title: "Agendar — Gabi Barros Nails",
  description: "Agende seu horário na Gabi Barros Nails — alongamentos, manicure e nail art à mão livre em Recife.",
};

export default function AgendarPage() {
  return (
    <SiteFrame booking>
      <Suspense fallback={null}>
        <BookingForm />
      </Suspense>
    </SiteFrame>
  );
}
