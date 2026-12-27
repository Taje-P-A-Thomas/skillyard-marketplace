"use client";

import { CheckCircle2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import PayPalButtons, { PaypalTestNote, type PaypalConfig } from "@/components/PayPalButtons";
import { ErrorBox, GigArt, Spinner } from "@/components/ui";
import { api, money, useApi } from "@/lib/client";

// PayPal test checkout (sandbox) for one order that is waiting for payment.
// The phone app opens this page with a short pay-link token (?t=...); on the web the
// signed-in buyer reaches it from the order page.

type Order = {
  id: number;
  status: string;
  package: string;
  price: number;
  buyer_fee: number;
  listing_title: string;
  category: string;
  seller_name: string;
  usd_total: string;
};

function PayInner() {
  const { id } = useParams<{ id: string }>();
  const t = useSearchParams().get("t") || "";
  const path = `/api/orders/${id}/paypal${t ? `?t=${encodeURIComponent(t)}` : ""}`;
  const { data, error, loading, setData } = useApi<{ order: Order }>(path);
  const { data: paypal, loading: configLoading } = useApi<PaypalConfig>("/api/paypal");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState("");

  if (loading || configLoading) return <Spinner />;
  if (error || !data)
    return (
      <div className="mx-auto max-w-md space-y-4 p-8">
        <ErrorBox message={error || "Order not found."} />
        {!t ? (
          <Link href={`/login?next=${encodeURIComponent(`/pay/${id}`)}`} className="btn-primary">
            Sign in to pay
          </Link>
        ) : null}
      </div>
    );
  const o = data.order;
  const held = o.price + o.buyer_fee;

  const confirm = async (paypalOrderId: string) => {
    setBusy(true);
    setErr("");
    try {
      setData(await api<{ order: Order }>(`/api/orders/${id}/paypal`, { body: { t, paypalOrderId } }));
      setUnconfirmed("");
    } catch (e) {
      setUnconfirmed(paypalOrderId);
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-5 px-4 py-10">
      <h1 className="text-2xl font-black">Pay with PayPal (test)</h1>
      <div className="card overflow-hidden">
        <GigArt category={o.category} className="h-24" size={32} />
        <div className="space-y-2 p-5 text-sm">
          <p className="text-slate-500">
            Order #{o.id} · <span className="capitalize">{o.package}</span> · {o.seller_name}
          </p>
          <p className="font-semibold leading-snug">{o.listing_title}</p>
          <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold">
            <span>Total held in escrow</span>
            <span>{money(held)}</span>
          </div>
          <p className="text-right text-xs text-slate-500">US${o.usd_total} through PayPal</p>
        </div>
      </div>

      {o.status !== "awaiting_payment" ? (
        <div className="card space-y-3 p-5 text-center">
          <CheckCircle2 className="mx-auto text-brand-600" size={36} />
          <p className="font-bold">Paid into escrow</p>
          <p className="text-sm text-slate-600">
            {money(held)} is held safely until you approve the work.
            {t ? " Go back to the Skillyard app; your order there updates by itself." : ""}
          </p>
          {t ? (
            <a href={`skillyard://order/${o.id}`} className="btn-primary w-full py-3">
              Back to the app
            </a>
          ) : (
            <Link href={`/orders/${o.id}`} className="btn-primary w-full py-3">
              View the order
            </Link>
          )}
        </div>
      ) : paypal?.enabled && paypal.clientId ? (
        <div className="card space-y-3 p-5">
          <PaypalTestNote usd={o.usd_total} rateText={paypal.rateText} />
          <ErrorBox message={err} />
          {busy ? (
            <p className="text-center text-sm text-slate-500" role="status">
              Checking the payment with PayPal…
            </p>
          ) : null}
          {unconfirmed ? (
            <button onClick={() => confirm(unconfirmed)} disabled={busy} className="btn-primary w-full py-3">
              Check the PayPal payment again
            </button>
          ) : (
            <PayPalButtons
              clientId={paypal.clientId}
              prepare={async () => ({
                usdCents: Math.round(Number(o.usd_total) * 100),
                description: `Skillyard order #${o.id}: ${o.listing_title} (test payment)`,
              })}
              onPaid={confirm}
              onError={() => setErr("PayPal couldn't finish the payment. Nothing was charged. Try again.")}
              onCancel={() => setErr("PayPal was closed before paying. Nothing was charged.")}
            />
          )}
          <p className="flex items-start gap-2 rounded-xl bg-brand-50 p-3 text-xs text-brand-900">
            <ShieldCheck size={16} className="shrink-0" /> Skillyard checks the payment with PayPal before the money
            goes into escrow. It is only released to the seller when you approve the delivery.
          </p>
        </div>
      ) : (
        <div className="card p-5 text-sm text-slate-600">
          PayPal test checkout isn&apos;t set up here yet. Pay with a demo card in the app instead.
        </div>
      )}
    </div>
  );
}

export default function PayPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <PayInner />
    </Suspense>
  );
}
