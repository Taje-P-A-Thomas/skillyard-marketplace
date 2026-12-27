// Pure pieces of the optional PayPal test checkout (sandbox), kept apart from React and the
// server so the web pages, the API and the tests all use the same figures.

/** Skillyard prices are in Jamaican dollars, but PayPal charges in US dollars. */
export const JMD_PER_USD = 155; // fixed demo rate: US$1 = J$155
export const DEMO_RATE_TEXT = `Demo rate: US$1 = J$${JMD_PER_USD}`;

/** Paying with PayPal is only offered when a public client ID is set. */
export function isPaypalEnabled(clientId: string | undefined) {
  return (clientId || "").trim().length > 0;
}

export function paypalSdkUrl(clientId: string) {
  return `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture`;
}

/** A J$ amount in whole US cents at the demo rate, never less than one cent. */
export function usdCentsForJmd(jmd: number) {
  return Math.max(1, Math.round((jmd * 100) / JMD_PER_USD));
}

/** US cents as PayPal writes amounts: "12.34". */
export function usdValue(cents: number) {
  return (cents / 100).toFixed(2);
}

/** The order PayPal creates: one purchase unit in US dollars. PayPal caps descriptions at 127 characters. */
export function paypalOrder(description: string, usdCents: number) {
  return {
    intent: "CAPTURE" as const,
    purchase_units: [
      { description: description.slice(0, 127), amount: { currency_code: "USD", value: usdValue(usdCents) } },
    ],
  };
}

/** A capture only counts when PayPal says COMPLETED and gives an order id. */
export function capturedOrderId(details: unknown): string | null {
  const d = details as { status?: unknown; id?: unknown } | null | undefined;
  return d?.status === "COMPLETED" && typeof d.id === "string" ? d.id : null;
}

/** PayPal order ids are short upper-case letters and digits; anything else is refused before PayPal is asked. */
export function isPaypalOrderId(id: unknown): id is string {
  return typeof id === "string" && /^[A-Z0-9]{8,32}$/.test(id);
}
