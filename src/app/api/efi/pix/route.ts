import { confirmDepositPayment } from "@/lib/confirm-deposit";

export const runtime = "nodejs";

const EFI_IP = "34.193.116.226";

type PixNotice = { txid?: string };

function requestIp(request: Request) {
  return (
    request.headers.get("x-nf-client-connection-ip") ||
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    ""
  );
}

function authorized(request: Request) {
  const url = new URL(request.url);
  const expected = process.env.EFI_WEBHOOK_HMAC ?? "";
  if (!expected || url.searchParams.get("hmac") !== expected) return false;
  if (process.env.NODE_ENV !== "production") return true;
  const ip = requestIp(request);
  return !ip || ip === EFI_IP;
}

async function settle(request: Request) {
  if (!authorized(request)) return new Response("não autorizado", { status: 401 });

  const body = (await request.json().catch(() => null)) as { pix?: PixNotice[] } | null;
  const notices = Array.isArray(body?.pix) ? body.pix : [];
  for (const notice of notices) {
    if (!notice.txid) continue;
    const result = await confirmDepositPayment({
      service: null,
      serviceLabel: "",
      levelLabel: "",
      lines: [],
      total: 0,
      date: "",
      time: "",
      name: "",
      phone: "",
      email: "",
      note: "",
      txid: notice.txid,
    });
    if (!result.ok && result.message === "O Pix do sinal ainda não caiu.") {
      return new Response("aguardando", { status: 500 });
    }
  }
  return new Response("200", { status: 200 });
}

export async function POST(request: Request) {
  return settle(request);
}

export async function GET(request: Request) {
  if (!authorized(request)) return new Response("não autorizado", { status: 401 });
  return new Response("200", { status: 200 });
}
