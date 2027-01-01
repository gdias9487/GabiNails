import { readFileSync } from "node:fs";
import https from "node:https";

const PRODUCTION_URL = "https://pix.api.efipay.com.br";
const SANDBOX_URL = "https://pix-h.api.efipay.com.br";

type TokenCache = { value: string; expiresAt: number };

let tokenCache: TokenCache | null = null;

export function efiConfigured() {
  return Boolean(
    process.env.EFI_CLIENT_ID &&
      process.env.EFI_CLIENT_SECRET &&
      process.env.EFI_PIX_KEY &&
      (process.env.EFI_CERTIFICATE_BASE64 || process.env.EFI_CERTIFICATE_PATH),
  );
}

function baseUrl() {
  return process.env.EFI_SANDBOX === "true" ? SANDBOX_URL : PRODUCTION_URL;
}

function certificate() {
  const encoded = process.env.EFI_CERTIFICATE_BASE64?.trim();
  if (encoded) return Buffer.from(encoded, "base64");
  const path = process.env.EFI_CERTIFICATE_PATH?.trim();
  if (path) return readFileSync(path);
  throw new Error("Certificado da Efí não configurado.");
}

function request(
  method: string,
  path: string,
  body?: unknown,
  token?: string,
  extraHeaders?: Record<string, string>,
) {
  const payload = body === undefined ? "" : JSON.stringify(body);
  const url = new URL(path, baseUrl());
  const headers: Record<string, string> = { Accept: "application/json", "Accept-Encoding": "identity" };
  if (payload) {
    headers["Content-Type"] = "application/json";
    headers["Content-Length"] = String(Buffer.byteLength(payload));
  }
  if (token) headers.Authorization = `Bearer ${token}`;
  else {
    const clientId = process.env.EFI_CLIENT_ID ?? "";
    const clientSecret = process.env.EFI_CLIENT_SECRET ?? "";
    headers.Authorization = `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`;
  }
  if (extraHeaders) Object.assign(headers, extraHeaders);

  return new Promise<{ status: number; json: Record<string, unknown> }>((resolve, reject) => {
    const req = https.request(
      url,
      { method, headers, pfx: certificate(), passphrase: process.env.EFI_CERTIFICATE_PASSWORD ?? "" },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
        res.on("end", () => {
          const raw = Buffer.concat(chunks).toString("utf8");
          let json: Record<string, unknown> = {};
          if (raw) {
            try {
              json = JSON.parse(raw) as Record<string, unknown>;
            } catch {
              json = {};
            }
          }
          resolve({ status: res.statusCode ?? 0, json });
        });
      },
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function accessToken() {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 30_000) return tokenCache.value;
  const response = await request("POST", "/oauth/token", { grant_type: "client_credentials" });
  const token = typeof response.json.access_token === "string" ? response.json.access_token : "";
  const expiresIn = typeof response.json.expires_in === "number" ? response.json.expires_in : 300;
  if (response.status !== 200 || !token) throw new Error("A Efí não autorizou a aplicação.");
  tokenCache = { value: token, expiresAt: Date.now() + expiresIn * 1000 };
  return token;
}

export function createPixTxid() {
  const raw = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^a-zA-Z0-9]/g, "");
  return `GABI${raw}`.slice(0, 32).padEnd(26, "0");
}

export async function createImmediateCharge(input: { txid: string; amount: number; expiresIn: number }) {
  const token = await accessToken();
  const response = await request(
    "PUT",
    `/v2/cob/${input.txid}`,
    {
      calendario: { expiracao: input.expiresIn },
      valor: { original: input.amount.toFixed(2) },
      chave: process.env.EFI_PIX_KEY,
      solicitacaoPagador: "Sinal Gabi Barros Nails",
    },
    token,
  );
  const pixCopy = typeof response.json.pixCopiaECola === "string" ? response.json.pixCopiaECola : "";
  if (response.status === 409) {
    const existing = await readImmediateCharge(input.txid);
    if (existing.pixCopy) return { txid: input.txid, pixCopy: existing.pixCopy };
  }
  if (response.status !== 201 || !pixCopy) throw new Error("A Efí não criou a cobrança do sinal.");
  return { txid: input.txid, pixCopy };
}

export async function readImmediateCharge(txid: string) {
  const token = await accessToken();
  const response = await request("GET", `/v2/cob/${txid}`, undefined, token);
  if (response.status !== 200) throw new Error("Não consegui consultar o Pix.");
  const status = typeof response.json.status === "string" ? response.json.status : "";
  const pixCopy = typeof response.json.pixCopiaECola === "string" ? response.json.pixCopiaECola : "";
  const valor = response.json.valor;
  const original =
    valor && typeof valor === "object" && "original" in valor && typeof valor.original === "string"
      ? valor.original
      : "";
  return { status, amount: original, pixCopy };
}

export async function registerPixWebhook(webhookUrl: string) {
  const key = process.env.EFI_PIX_KEY?.trim();
  if (!key) throw new Error("Chave Pix da Efí não configurada.");
  const token = await accessToken();
  const response = await request(
    "PUT",
    `/v2/webhook/${encodeURIComponent(key)}`,
    { webhookUrl },
    token,
    { "x-skip-mtls-checking": "true" },
  );
  if (response.status !== 200 && response.status !== 201) {
    throw new Error("A Efí não registrou o webhook do Pix.");
  }
}
