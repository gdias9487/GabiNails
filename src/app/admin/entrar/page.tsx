import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";
import { safeAdminPath } from "@/lib/admin-session";

export const metadata: Metadata = {
  title: "Entrar — Gabi Barros Nails",
  robots: { index: false, follow: false },
};

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const requested = Array.isArray(params.next) ? params.next[0] : params.next;

  return (
    <div className="studio">
      <div className="studio-bar">A agenda, os clientes e os serviços, num cantinho só seu</div>
      <main className="studio-gate">
        <Link className="studio-logo" href="/" aria-label="Gabi Barros Nails — Início">
          <i>gabi barros</i>
          <span>nails.</span>
        </Link>
        <h1>Área da Gabi</h1>
        <p>Entra com a senha para ver a agenda, os clientes e os serviços.</p>
        <LoginForm nextPath={safeAdminPath(requested)} />
      </main>
    </div>
  );
}
