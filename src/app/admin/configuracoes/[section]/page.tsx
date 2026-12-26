"use client";

import { useParams } from "next/navigation";
import { SettingsScreen } from "@/components/admin/settings-screen";

export default function ConfiguracoesSectionPage() {
  const params = useParams<{ section: string }>();
  return <SettingsScreen section={String(params.section ?? "")} />;
}
