const rupees = new Intl.NumberFormat("bn-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export function isPopupId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function formatPopupAmount(paisa: number) {
  return rupees.format(paisa / 100);
}

export function formatRestaurantRate(paisa: number, unit: "event" | "guest") {
  const suffix = unit === "guest" ? "প্রতি অতিথি" : "প্রতি অনুষ্ঠান";
  return `${formatPopupAmount(paisa)} · ${suffix}`;
}

const scheduleDate = new Intl.DateTimeFormat("bn-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export const popupStatusLabel = {
  awaiting_deposit: "অগ্রিম পেমেন্ট অপেক্ষমাণ",
  pending_approval: "অনুমোদনের অপেক্ষায়",
  confirmed: "বুকিং নিশ্চিত",
  declined: "অনুরোধ প্রত্যাখ্যাত",
  cancelled: "বাতিল",
  expired: "সময় পেরিয়েছে",
};

export const bookingDepositPaisa = 9900;

export function withinCashfreeRefundWindow(startsAt: Date, now: Date) {
  return startsAt.getTime() - now.getTime() < 180 * 24 * 60 * 60 * 1000;
}

export function bookingDateInIndia(value: Date) {
  return new Date(value.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

export function bookingRefundPaisa(amountPaid: number, deposit: number, outcome: "customer" | "merchant") {
  return outcome === "customer" ? Math.min(amountPaid, deposit) : amountPaid;
}

export function popupRefundStatusLabel(status: string) {
  if (status === "succeeded") return "ফেরত সম্পন্ন";
  if (status === "failed") return "ফেরত যাচাই প্রয়োজন";
  return "ফেরত প্রক্রিয়াধীন";
}

export function formatPopupDate(value: Date) {
  return scheduleDate.format(value);
}

export function parsePopupLocalTime(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+05:30`);
  if (!Number.isFinite(date.getTime())) return null;
  const local = new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 16);
  return local === value ? date : null;
}

export function normalizePopupPhone(value: string) {
  const digits = value.replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - 0x09e6))
    .replace(/[\s()-]/g, "").replace(/^\+91/, "");
  return /^[0-9]{10}$/.test(digits) ? digits : null;
}

export function popupPrice(
  kind: "private" | "event",
  unit: "event" | "guest",
  unitPrice: number,
  deposit: number,
  partySize: number,
  fixedDeposit = false,
) {
  const totalInPaisa = unitPrice * (kind === "event" || unit === "guest" ? partySize : 1);
  const depositInPaisa = fixedDeposit ? deposit : Math.min(totalInPaisa, deposit * (kind === "event" ? partySize : 1));
  return { totalInPaisa, depositInPaisa };
}
