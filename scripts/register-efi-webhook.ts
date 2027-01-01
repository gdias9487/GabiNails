import { config } from "dotenv";
import { registerPixWebhook } from "../src/lib/efi";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://gabibarrosnails.netlify.app").replace(/\/$/, "");
  const hmac = process.env.EFI_WEBHOOK_HMAC?.trim();
  if (!hmac) throw new Error("EFI_WEBHOOK_HMAC não está definido.");
  const webhookUrl = `${base}/api/efi/pix?hmac=${encodeURIComponent(hmac)}&ignorar=`;
  await registerPixWebhook(webhookUrl);
  console.log("Webhook do Pix registrado.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Falha ao registrar o webhook.");
  process.exit(1);
});
