const thb = new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" });

/** Prices are stored in satang (1 baht = 100 satang). */
export function formatPrice(satang: number) {
  return thb.format(satang / 100);
}
