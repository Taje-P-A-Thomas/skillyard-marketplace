"use client";

import { CreditCard, Lock, ShieldCheck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { ErrorBox, GigArt, Spinner } from "@/components/ui";
import { api, money, useApi } from "@/lib/client";

type Pkg = { price: number; days: number; features: string[] };
type L = { id: number; title: string; category: string; seller_name: string; packages: Record<string, Pkg> };

function CheckoutInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const { me, ready } = useSession();
  const listingId = sp.get("listing");
  const pkg = (sp.get("package") || "standard") as "basic" | "standard" | "premium";
  const { data, loading } = useApi<{ listing: L }>(listingId ? `/api/listings/${listingId}` : null);
  const [req, setReq] = useState("");
  const [card, setCard] = useState("visa");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (ready && !me) router.replace(`/login?next=${encodeURIComponent(`/checkout?${sp}`)}`);
  }, [ready, me, router, sp]);
  if (loading || !data) return <Spinner />;
  const l = data.listing;
  const p = l.packages[pkg];
  const fee = Math.round(p.price * 0.05);

  const pay = async () => {
    if (req.trim().length < 10) {
      setErr("Tell the seller what you need in a sentence or two.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const { id } = await api<{ id: number }>("/api/orders", {
        body: { listingId: l.id, package: pkg, requirements: req },
      });
      await new Promise((r) => setTimeout(r, 900)); // pretend the card is processing
      await api(`/api/orders/${id}`, { body: { action: "pay", method: card } });
      router.push(`/orders/${id}?new=1`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 md:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <h1 className="text-3xl font-black">Checkout</h1>
        <div className="card p-5">
          <label className="label">What do you need?</label>
          <textarea
            value={req}
            onChange={(e) => setReq(e.target.value)}
            rows={5}
            className="input"
            placeholder="Share the details: names, colours, dates, sizes, links to examples…"
          />
          <p className="mt-2 text-xs text-slate-500">This goes to {l.seller_name.split(" ")[0]} with your order.</p>
        </div>
        <div className="card p-5">
          <label className="label">Pay with</label>
          <div className="space-y-2">
            {[
              { id: "visa", t: "Visa •••• 4242" },
              { id: "mc", t: "Mastercard •••• 5454" },
            ].map((c) => (
              <button
                key={c.id}
                onClick={() => setCard(c.id)}
                className={`flex w-full items-center gap-3 rounded-xl p-3 text-left ring-1 ${card === c.id ? "bg-brand-50 ring-brand-500" : "ring-slate-200"}`}
              >
                <CreditCard size={18} className="text-brand-700" />{" "}
                <span className="flex-1 text-sm font-semibold">{c.t}</span>
                <span className="text-xs text-slate-500">Demo card</span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Demo checkout. No card details are collected and no money moves.
          </p>
        </div>
      </div>
      <aside className="md:pt-14">
        <div className="card overflow-hidden">
          <GigArt category={l.category} className="h-28" size={36} />
          <div className="space-y-3 p-5 text-sm">
            <p className="font-semibold leading-snug">{l.title}</p>
            <p className="capitalize text-slate-500">
              {pkg} package · {p.days} day delivery
            </p>
            <div className="space-y-1.5 border-t border-slate-100 pt-3">
              <div className="flex justify-between">
                <span className="text-slate-500">Service</span>
                <span>{money(p.price)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Service fee (5%)</span>
                <span>{money(fee)}</span>
              </div>
              <div className="flex justify-between pt-1 text-base font-bold">
                <span>Total</span>
                <span>{money(p.price + fee)}</span>
              </div>
            </div>
            <ErrorBox message={err} />
            <button onClick={pay} disabled={busy} className="btn-primary w-full py-3">
              <Lock size={16} /> {busy ? "Processing…" : `Pay ${money(p.price + fee)}`}
            </button>
            <p className="flex items-start gap-2 rounded-xl bg-brand-50 p-3 text-xs text-brand-900">
              <ShieldCheck size={16} className="shrink-0" /> Your payment is held by Skillyard and only released to the
              seller when you approve the delivery.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}

export default function Checkout() {
  return (
    <Suspense fallback={<Spinner />}>
      <CheckoutInner />
    </Suspense>
  );
}
