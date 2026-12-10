/**
 * Facts the policy pages quote. Fill in the [bracketed] values before launch.
 * Changing SELLER_AGREEMENT_VERSION asks every shop to accept the new text.
 */
export const LEGAL = {
  platform: "PetShop",
  operator: "[ชื่อบุคคลหรือนิติบุคคลผู้ให้บริการ]",
  address: "[ที่อยู่ผู้ให้บริการ]",
  email: "[อีเมลติดต่อ]",
  phone: "[เบอร์โทรติดต่อ]",
  /** When these texts took effect, shown at the top of each page */
  updated: "10 ธันวาคม 2569",
};

/** Bump (YYYY-MM-DD) whenever /seller-agreement changes in substance. */
export const SELLER_AGREEMENT_VERSION = "2026-12-10";

export const POLICY_LINKS = [
  { href: "/terms", label: "ข้อกำหนดการใช้งาน" },
  { href: "/privacy", label: "นโยบายความเป็นส่วนตัว" },
  { href: "/refund-policy", label: "การจัดส่งและคืนเงิน" },
  { href: "/seller-agreement", label: "ข้อตกลงร้านค้า" },
] as const;
