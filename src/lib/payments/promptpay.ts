/**
 * Thai PromptPay QR (EMVCo "Thai QR Payment") with a fixed amount.
 * Any Thai banking app can scan it; the amount is filled in for the customer.
 */

const field = (id: string, value: string) => id + String(value.length).padStart(2, "0") + value;

/** CRC-16/CCITT-FALSE, as the EMVCo spec requires (uppercase hex, 4 digits). */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** A phone (10 digits), national/tax ID (13) or e-wallet ID (15). */
export function isPromptPayId(id: string) {
  return /^(0\d{9}|\d{13}|\d{15})$/.test(id.replace(/\D/g, ""));
}

export function promptPayPayload(id: string, amountSatang: number): string {
  const digits = id.replace(/\D/g, "");
  if (!isPromptPayId(digits)) throw new Error("invalid PromptPay ID");

  const target =
    digits.length === 15
      ? field("03", digits) // e-wallet
      : digits.length === 13
        ? field("02", digits) // national or tax ID
        : field("01", ("0000000000000" + digits.replace(/^0/, "66")).slice(-13)); // phone: 0066 + 9 digits

  const body =
    field("00", "01") +
    field("01", "12") + // one-time QR, because it carries an amount
    field("29", field("00", "A000000677010111") + target) +
    field("58", "TH") +
    field("53", "764") + // THB
    field("54", (amountSatang / 100).toFixed(2)) +
    "6304";
  return body + crc16(body);
}
