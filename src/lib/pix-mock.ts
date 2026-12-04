const PIX_KEY = "mock.gabi.nails@example.com";
const MERCHANT = "GABI BARROS NAILS";
const CITY = "RECIFE";

function field(id: string, value: string) {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

/** CRC16-CCITT (poly 0x1021, init 0xFFFF), the checksum used by Pix. */
export function pixCrc16(payload: string) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) !== 0 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Builds a Pix "copia e cola" that looks like a real charge.
 * The key is on example.com, so a bank rejects it and no money moves.
 */
export function buildMockPixPayload(amount: number, txid: string) {
  const merchantAccount = field("00", "br.gov.bcb.pix") + field("01", PIX_KEY);
  const additional = field("05", txid.slice(0, 25));
  const body =
    field("00", "01") +
    field("26", merchantAccount) +
    field("52", "0000") +
    field("53", "986") +
    field("54", amount.toFixed(2)) +
    field("58", "BR") +
    field("59", MERCHANT) +
    field("60", CITY) +
    field("62", additional) +
    "6304";
  return body + pixCrc16(body);
}

export function createTxid() {
  const raw = (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(16).slice(2)).replace(
    /-/g,
    "",
  );
  return `GABI${raw.slice(0, 16).toUpperCase()}`;
}
