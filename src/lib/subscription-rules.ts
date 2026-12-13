export const onlineTerms = [1, 3, 6, 12];
export type SubscriptionFormat = "online" | "print";

export function validSubscriptionTerm(format: unknown, months: number): format is SubscriptionFormat {
  return (format === "online" && onlineTerms.includes(months)) || (format === "print" && months === 12);
}

export function subscriptionFormatLabel(format: SubscriptionFormat) {
  return format === "print" ? "ছাপা সংস্করণ" : "অনলাইন সংস্করণ";
}

export type DeliveryAddress = { recipient: string; address: string; city: string; state: string; pin: string };

export function readDeliveryAddress(input: Record<string, unknown>): DeliveryAddress | null {
  const field = (key: string, max: number) => {
    const value = typeof input[key] === "string" ? input[key].trim() : "";
    return value.length <= max && !value.includes("\0") ? value : "";
  };
  const delivery = { recipient: field("recipient", 120), address: field("address", 300), city: field("city", 100), state: field("state", 100), pin: field("pin", 6) };
  return delivery.recipient && delivery.address && delivery.city && delivery.state && /^[1-9]\d{5}$/.test(delivery.pin) ? delivery : null;
}
