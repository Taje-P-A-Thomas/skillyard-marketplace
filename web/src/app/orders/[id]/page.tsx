"use client";

import { AlertTriangle, CheckCircle2, Clock, Lock, PartyPopper, Star } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Chat } from "@/components/Chat";
import { useSession } from "@/components/session";
import { Avatar, Badge, ErrorBox, GigArt, Spinner } from "@/components/ui";
import { api, money, useApi } from "@/lib/client";

type Order = {
  id: number;
  status: string;
  package: string;
  price: number;
  buyer_fee: number;
  commission: number;
  days: number;
  requirements: string;
  delivery_note: string;
  dispute_reason: string;
  resolution: string;
  created_at: string;
  paid_at: string | null;
  delivered_at: string | null;
  closed_at: string | null;
  listing_id: number;
  listing_title: string;
  category: string;
  buyer_id: number;
  seller_id: number;
  buyer_name: string;
  buyer_color: string;
  seller_name: string;
  seller_color: string;
  conversation_id: number | null;
  review: { rating: number; body: string } | null;
  ledger: { kind: string; amount: number; note: string; created_at: string }[];
};

const STEPS = [
  { key: "paid", label: "Paid into escrow" },
  { key: "work", label: "Seller working" },
  { key: "delivered", label: "Delivered" },
  { key: "done", label: "Approved and paid out" },
];

function stepIndex(s: string) {
  return (
    { awaiting_payment: -1, in_progress: 1, delivered: 2, disputed: 2, completed: 3, refunded: 3, cancelled: 0 }[s] ?? 0
  );
}

function OrderInner() {
  const { id } = useParams<{ id: string }>();
  const fresh = useSearchParams().get("new");
  const { me } = useSession();
  const { data, loading, error, setData } = useApi<{ order: Order }>(`/api/orders/${id}`, { poll: 6000 });
  const { data: paypal } = useApi<{ enabled: boolean }>("/api/paypal");
  const [text, setText] = useState("");
  const [mode, setMode] = useState<"" | "deliver" | "revision" | "dispute">("");
  const [stars, setStars] = useState(5);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (loading) return <Spinner />;
  if (error || !data)
    return (
      <div className="mx-auto max-w-3xl p-8">
        <ErrorBox message={error} />
      </div>
    );
  const o = data.order;
  const role = me?.role === "admin" ? "admin" : me?.id === o.seller_id ? "seller" : "buyer";
  const held = o.price + o.buyer_fee;
  const net = o.price - o.commission;
  const step = stepIndex(o.status);
  const due = o.paid_at ? new Date(new Date(o.paid_at).getTime() + o.days * 86400000) : null;

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ order: Order }>(`/api/orders/${id}`, { body: { action, ...extra } });
      setData(r);
      setMode("");
      setText("");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {fresh && o.status === "in_progress" ? (
        <div className="mb-6 flex items-center gap-3 rounded-2xl bg-brand-600 p-4 text-white">
          <PartyPopper />{" "}
          <div>
            <p className="font-semibold">Order placed</p>
            <p className="text-sm text-emerald-50">
              {money(held)} is held safely. {o.seller_name.split(" ")[0]} has been told and can start now.
            </p>
          </div>
        </div>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-5">
          <div className="card flex items-center gap-4 p-4">
            <GigArt category={o.category} className="h-20 w-20 shrink-0 rounded-2xl" size={30} />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-500">
                Order #{o.id} · <span className="capitalize">{o.package}</span>
              </p>
              <Link href={`/gig/${o.listing_id}`} className="line-clamp-2 font-bold hover:text-brand-700">
                {o.listing_title}
              </Link>
              <div className="mt-1 flex items-center gap-3 text-sm text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Avatar name={o.buyer_name} color={o.buyer_color} size={18} /> {o.buyer_name}
                </span>
                <span>→</span>
                <span className="flex items-center gap-1.5">
                  <Avatar name={o.seller_name} color={o.seller_color} size={18} /> {o.seller_name}
                </span>
              </div>
            </div>
            <Badge status={o.status} />
          </div>

          <div className="card p-5">
            <div className="flex items-center">
              {STEPS.map((s, i) => (
                <div key={s.key} className="flex flex-1 items-center last:flex-none">
                  <div className="flex flex-col items-center gap-1.5">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${i <= step ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-400"} ${o.status === "disputed" && i === 2 ? "!bg-orange-700" : ""}`}
                    >
                      {i < step || o.status === "completed" ? <CheckCircle2 size={18} /> : i + 1}
                    </div>
                    <span className="w-20 text-center text-[11px] font-semibold text-slate-500">{s.label}</span>
                  </div>
                  {i < STEPS.length - 1 ? (
                    <div className={`mx-1 mb-5 h-1 flex-1 rounded ${i < step ? "bg-brand-600" : "bg-slate-100"}`} />
                  ) : null}
                </div>
              ))}
            </div>
            {due && ["in_progress"].includes(o.status) ? (
              <p className="mt-4 flex items-center gap-2 text-sm text-slate-600">
                <Clock size={16} /> Due by{" "}
                {due.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}
              </p>
            ) : null}
          </div>

          <div className="card space-y-3 p-5">
            <h2 className="font-bold">Brief from {o.buyer_name.split(" ")[0]}</h2>
            <p className="whitespace-pre-line text-sm text-slate-600">{o.requirements || "No details given."}</p>
            {o.delivery_note ? (
              <>
                <h2 className="pt-2 font-bold">Delivery</h2>
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{o.delivery_note}</p>
              </>
            ) : null}
            {o.dispute_reason ? (
              <>
                <h2 className="pt-2 font-bold">Dispute</h2>
                <p className="flex gap-2 rounded-xl bg-orange-50 p-3 text-sm text-orange-900">
                  <AlertTriangle size={16} className="shrink-0" /> {o.dispute_reason}
                </p>
              </>
            ) : null}
            {o.resolution ? (
              <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">Resolution: {o.resolution}</p>
            ) : null}
          </div>

          {/* What can this person do now? */}
          <div className="card space-y-3 p-5">
            <h2 className="font-bold">Next step</h2>
            <ErrorBox message={err} />
            {role === "buyer" && o.status === "delivered" && !mode ? (
              <div className="flex flex-wrap gap-2">
                <button disabled={busy} onClick={() => act("approve")} className="btn-primary">
                  <CheckCircle2 size={16} /> Approve and release {money(net)}
                </button>
                <button onClick={() => setMode("revision")} className="btn-ghost">
                  Ask for changes
                </button>
                <button onClick={() => setMode("dispute")} className="btn-danger">
                  Report a problem
                </button>
              </div>
            ) : null}
            {role === "buyer" && o.status === "in_progress" && !mode ? (
              <div className="flex flex-wrap items-center gap-2">
                <p className="flex-1 text-sm text-slate-600">
                  {o.seller_name.split(" ")[0]} is working on it. You'll be able to approve once it's delivered.
                </p>
                <button disabled={busy} onClick={() => act("cancel")} className="btn-ghost">
                  Cancel and refund
                </button>
                <button onClick={() => setMode("dispute")} className="btn-danger">
                  Report a problem
                </button>
              </div>
            ) : null}
            {role === "seller" && o.status === "in_progress" && !mode ? (
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setMode("deliver")} className="btn-primary">
                  Deliver the work
                </button>
                <button disabled={busy} onClick={() => act("cancel")} className="btn-ghost">
                  Cancel order
                </button>
              </div>
            ) : null}
            {role === "seller" && o.status === "delivered" ? (
              <p className="text-sm text-slate-600">
                Waiting for {o.buyer_name.split(" ")[0]} to approve. {money(net)} will land in your wallet.
              </p>
            ) : null}
            {o.status === "disputed" && role !== "admin" ? (
              <p className="text-sm text-slate-600">
                Skillyard is reviewing this. The money stays held until it's resolved.
              </p>
            ) : null}
            {role === "admin" && o.status === "disputed" ? (
              <div className="space-y-2">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={2}
                  className="input"
                  placeholder="Note for both sides (optional)"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={busy}
                    onClick={() => act("resolve", { resolution: "refund", note: text })}
                    className="btn-danger"
                  >
                    Refund buyer {money(held)}
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => act("resolve", { resolution: "release", note: text })}
                    className="btn-primary"
                  >
                    Release {money(net)} to seller
                  </button>
                </div>
              </div>
            ) : null}
            {mode ? (
              <div className="space-y-2">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={3}
                  className="input"
                  placeholder={
                    mode === "deliver"
                      ? "What are you delivering? Add links to files."
                      : mode === "revision"
                        ? "What would you like changed?"
                        : "What went wrong?"
                  }
                />
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    onClick={() => act(mode, mode === "dispute" ? { reason: text } : { note: text })}
                    className={mode === "dispute" ? "btn-danger" : "btn-primary"}
                  >
                    {mode === "deliver" ? "Send delivery" : mode === "revision" ? "Request changes" : "Open dispute"}
                  </button>
                  <button
                    onClick={() => {
                      setMode("");
                      setErr("");
                    }}
                    className="btn-ghost"
                  >
                    Back
                  </button>
                </div>
              </div>
            ) : null}
            {o.status === "completed" && role === "buyer" ? (
              o.review ? (
                <p className="text-sm text-slate-600">
                  You rated this <b>{o.review.rating} stars</b>: “{o.review.body}”
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm font-semibold">How did it go?</p>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} onClick={() => setStars(n)} aria-label={`${n} stars`}>
                        <Star size={26} className={n <= stars ? "fill-sun-400 text-sun-400" : "text-slate-300"} />
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    rows={2}
                    className="input"
                    placeholder="A few words for other buyers"
                  />
                  <button
                    disabled={busy}
                    onClick={() => act("review", { rating: stars, body: text })}
                    className="btn-primary"
                  >
                    Post review
                  </button>
                </div>
              )
            ) : null}
            {["completed", "refunded", "cancelled"].includes(o.status) &&
            !(o.status === "completed" && role === "buyer") ? (
              <p className="text-sm text-slate-600">This order is closed.</p>
            ) : null}
            {o.status === "awaiting_payment" && role === "buyer" ? (
              <div className="flex flex-wrap gap-2">
                <button disabled={busy} onClick={() => act("pay")} className="btn-primary">
                  Pay {money(held)} (demo)
                </button>
                {paypal?.enabled ? (
                  <Link href={`/pay/${o.id}`} className="btn-ghost">
                    Pay with PayPal (test sandbox)
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="space-y-5">
          <div className="card p-5">
            <h2 className="flex items-center gap-2 font-bold">
              <Lock size={16} className="text-brand-600" /> Escrow
            </h2>
            <div className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Service</span>
                <span>{money(o.price)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Buyer service fee</span>
                <span>{money(o.buyer_fee)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Paid by buyer</span>
                <span>{money(held)}</span>
              </div>
              <div className="flex justify-between pt-2 text-slate-500">
                <span>Skillyard commission (10%)</span>
                <span>-{money(o.commission)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Seller receives</span>
                <span>{money(net)}</span>
              </div>
            </div>
            <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
              {o.ledger.map((g, i) => (
                <div key={i} className="flex items-center justify-between text-xs">
                  <span className="capitalize text-slate-600">
                    {g.kind} · {g.note}
                  </span>
                  <span
                    className={`font-semibold ${g.kind === "refund" ? "text-slate-700" : g.kind === "release" ? "text-brand-700" : ""}`}
                  >
                    {money(g.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
          {o.conversation_id ? (
            <div className="card h-[520px]">
              <Chat id={o.conversation_id} className="h-full" />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function OrderPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <OrderInner />
    </Suspense>
  );
}
