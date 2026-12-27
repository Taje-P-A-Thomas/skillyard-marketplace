"use client";

import { useEffect, useRef, useState } from "react";
import { capturedOrderId, paypalOrder, paypalSdkUrl } from "@/lib/paypal";

// Optional PayPal test checkout (sandbox). It is only shown when the server says PayPal is set up
// (GET /api/paypal); without it the checkout works exactly as before with the demo card.

export type PaypalConfig = {
  enabled: boolean;
  clientId: string | null;
  rate: number;
  rateText: string;
  sandbox: boolean;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    paypal?: any;
  }
}

let sdk: Promise<any> | null = null;

function loadSdk(clientId: string): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.paypal) return Promise.resolve(window.paypal);
  if (!sdk) {
    sdk = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = paypalSdkUrl(clientId);
      s.async = true;
      s.dataset.paypalSdk = "skillyard";
      s.onload = () => (window.paypal ? resolve(window.paypal) : reject(new Error("PayPal SDK missing")));
      s.onerror = () => reject(new Error("PayPal SDK failed to load"));
      document.head.appendChild(s);
    }).catch((e) => {
      sdk = null;
      document.querySelector("script[data-paypal-sdk]")?.remove();
      throw e;
    });
  }
  return sdk;
}

type Props = {
  clientId: string;
  // Runs when the buyer taps the PayPal button: get the order ready and say what to charge
  // (US cents, from the server). Return null to stop (for example, a missing brief).
  prepare: () => Promise<{ usdCents: number; description: string } | null>;
  // Runs after PayPal reports a completed capture, with the PayPal order id.
  onPaid: (paypalOrderId: string) => Promise<void> | void;
  onError?: () => void;
  onCancel?: () => void;
};

export default function PayPalButtons({ clientId, prepare, onPaid, onError, onCancel }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const cb = useRef({ prepare, onPaid, onError, onCancel });
  useEffect(() => {
    cb.current = { prepare, onPaid, onError, onCancel };
  });

  useEffect(() => {
    let buttons: any = null;
    let alive = true;
    let stopped = false;
    loadSdk(clientId)
      .then((paypal) => {
        if (!alive || !box.current) return;
        buttons = paypal.Buttons({
          style: { shape: "rect", layout: "vertical", label: "pay", height: 45 },
          createOrder: async (_data: unknown, actions: any) => {
            stopped = false;
            const ready = await cb.current.prepare();
            if (!ready) {
              stopped = true;
              throw new Error("stopped");
            }
            return actions.order.create(paypalOrder(ready.description, ready.usdCents));
          },
          onApprove: async (_data: unknown, actions: any) => {
            const orderId = capturedOrderId(await actions.order.capture());
            if (!orderId) throw new Error("Capture not completed");
            await cb.current.onPaid(orderId);
          },
          onCancel: () => cb.current.onCancel?.(),
          onError: () => {
            if (!stopped) cb.current.onError?.();
          },
        });
        return buttons.render(box.current).then(() => alive && setStatus("ready"));
      })
      .catch(() => alive && setStatus("failed"));
    return () => {
      alive = false;
      try {
        buttons?.close?.();
      } catch {}
    };
  }, [clientId]);

  return (
    <div>
      {status === "loading" && (
        <p className="py-2 text-sm text-slate-500" role="status">
          Loading PayPal…
        </p>
      )}
      {status === "failed" && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          PayPal couldn&apos;t load right now. You can still pay with a demo card.
        </p>
      )}
      <div ref={box} data-testid="paypal-buttons" />
    </div>
  );
}

/** The amber line every PayPal checkout shows, so nobody mistakes it for a real payment. */
export function PaypalTestNote({ usd, rateText }: { usd: string; rateText: string }) {
  return (
    <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900 ring-1 ring-amber-200">
      <strong>Test payment.</strong> This uses the PayPal sandbox: sign in with a PayPal sandbox test buyer account. No
      real money moves. PayPal charges US${usd} ({rateText}).
    </p>
  );
}
