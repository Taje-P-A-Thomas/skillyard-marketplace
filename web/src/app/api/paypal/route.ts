import { DEMO_RATE_TEXT, isPaypalEnabled, JMD_PER_USD } from "@/lib/paypal";
import { paypalReady } from "@/lib/paypalVerify";

export const dynamic = "force-dynamic";

/**
 * Whether the PayPal test checkout (sandbox) is offered. It is only switched on when the
 * public client ID and the server's secret are both set, so the server can check every payment.
 * The client ID is public by design (PayPal's buttons need it in the browser).
 */
export async function GET() {
  const clientId = (process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID || "").trim();
  const enabled = isPaypalEnabled(clientId) && paypalReady();
  return Response.json({
    enabled,
    clientId: enabled ? clientId : null,
    rate: JMD_PER_USD,
    rateText: DEMO_RATE_TEXT,
    sandbox: (process.env.PAYPAL_ENV || "").trim().toLowerCase() !== "live",
  });
}
