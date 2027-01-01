import { describe, expect, it } from "vitest";
import { createPixTxid } from "@/lib/efi";
import { createTxid } from "@/lib/booking-draft";

describe("txid do Pix", () => {
  it("fica entre 26 e 35 caracteres alfanuméricos", () => {
    for (const txid of [createPixTxid(), createTxid()]) {
      expect(txid).toMatch(/^[A-Za-z0-9]{26,35}$/);
    }
  });
});
