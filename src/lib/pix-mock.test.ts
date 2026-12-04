import { describe, expect, it } from "vitest";
import { buildMockPixPayload, pixCrc16 } from "@/lib/pix-mock";

describe("buildMockPixPayload", () => {
  it("fecha com o CRC do próprio código e carrega o valor", () => {
    const payload = buildMockPixPayload(80, "GABI1234ABCD");
    expect(payload.startsWith("000201")).toBe(true);
    expect(payload.includes("5802BR")).toBe(true);
    expect(payload.includes("540580.00")).toBe(true);
    expect(payload.includes("mock.gabi.nails@example.com")).toBe(true);
    const body = payload.slice(0, -4);
    expect(payload.endsWith(pixCrc16(body))).toBe(true);
    expect(payload.endsWith(pixCrc16(payload))).toBe(false);
  });
});
