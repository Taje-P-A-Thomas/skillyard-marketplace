"use client";

import { Check, Clock, Lock, MapPin, MessageCircle } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { GigCard, type ListingLite } from "@/components/GigCard";
import { useSession } from "@/components/session";
import { Avatar, cat, ErrorBox, GigArt, Spinner, Stars } from "@/components/ui";
import { ago, api, money, useApi } from "@/lib/client";

type Pkg = { price: number; days: number; features: string[] };
type Listing = ListingLite & {
  description: string;
  packages: { basic: Pkg; standard: Pkg; premium: Pkg };
  seller_id: number;
  seller_headline: string;
  orders_count: number;
  reviews: { rating: number; body: string; created_at: string; name: string; color: string }[];
  more: ListingLite[];
};

export default function Gig() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { me } = useSession();
  const { data, loading, error } = useApi<{ listing: Listing }>(`/api/listings/${id}`);
  const [tier, setTier] = useState<"basic" | "standard" | "premium">("standard");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (loading) return <Spinner />;
  if (error || !data)
    return (
      <div className="mx-auto max-w-3xl p-8">
        <ErrorBox message={error || "Not found"} />
      </div>
    );
  const l = data.listing;
  const p = l.packages[tier];
  const mine = me?.id === l.seller_id;

  const contact = async () => {
    if (!me) return router.push(`/login?next=/gig/${id}`);
    setBusy(true);
    try {
      const { id: c } = await api<{ id: number }>("/api/conversations", { body: { listingId: l.id } });
      router.push(`/messages?c=${c}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  const order = () =>
    me
      ? router.push(`/checkout?listing=${l.id}&package=${tier}`)
      : router.push(`/login?next=${encodeURIComponent(`/checkout?listing=${l.id}&package=${tier}`)}`);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <p className="mb-3 text-sm text-slate-500">{cat(l.category).name}</p>
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          <h1 className="text-3xl font-black leading-tight">{l.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            <Avatar name={l.seller_name} color={l.seller_color} size={40} />
            <div>
              <p className="font-semibold">{l.seller_name}</p>
              <p className="text-slate-500">{l.seller_headline}</p>
            </div>
            <span className="mx-1 h-6 w-px bg-slate-200" />
            <Stars value={l.rating} count={l.review_count} />
            <span className="flex items-center gap-1 text-slate-500">
              <MapPin size={14} /> {l.seller_location}
            </span>
            <span className="text-slate-500">{l.orders_count} orders</span>
          </div>
          <GigArt category={l.category} className="mt-6 h-72 rounded-3xl" size={84} />
          {l.status !== "active" ? (
            <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              This service is {l.status} and can't be booked right now.
            </div>
          ) : null}
          <h2 className="mt-8 text-xl font-bold">About this service</h2>
          <p className="mt-2 leading-relaxed text-slate-600">{l.description}</p>

          <h2 className="mt-10 text-xl font-bold">Reviews</h2>
          <div className="mt-3 space-y-3">
            {l.reviews.length ? (
              l.reviews.map((r, i) => (
                <div key={i} className="card p-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={r.name} color={r.color} size={32} />
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{r.name}</p>
                      <p className="text-xs text-slate-400">{ago(r.created_at)}</p>
                    </div>
                    <span className="text-sun-500">
                      {"★".repeat(r.rating)}
                      <span className="text-slate-200">{"★".repeat(5 - r.rating)}</span>
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{r.body}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No reviews yet. Be the first to book.</p>
            )}
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card overflow-hidden">
            <div className="grid grid-cols-3 border-b border-slate-100">
              {(["basic", "standard", "premium"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTier(t)}
                  className={`py-3 text-sm font-semibold capitalize ${tier === t ? "border-b-2 border-brand-600 text-brand-700" : "text-slate-500"}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="space-y-4 p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-3xl font-black">{money(p.price)}</span>
                <span className="flex items-center gap-1 text-sm text-slate-500">
                  <Clock size={14} /> {p.days} day{p.days > 1 ? "s" : ""}
                </span>
              </div>
              <ul className="space-y-2 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check size={16} className="mt-0.5 text-brand-600" /> {f}
                  </li>
                ))}
              </ul>
              <ErrorBox message={err} />
              {mine ? (
                <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">This is your listing.</p>
              ) : (
                <>
                  <button
                    onClick={order}
                    disabled={l.status !== "active" || me?.role === "admin"}
                    className="btn-primary w-full py-3"
                  >
                    Continue · {money(p.price)}
                  </button>
                  <button onClick={contact} disabled={busy || me?.role === "admin"} className="btn-ghost w-full">
                    <MessageCircle size={16} /> Message {l.seller_name.split(" ")[0]}
                  </button>
                </>
              )}
              <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
                <Lock size={12} /> Paid into escrow, released when you approve
              </p>
            </div>
          </div>
        </aside>
      </div>

      {l.more.length ? (
        <section className="mt-14">
          <h2 className="mb-4 text-xl font-bold">More from {l.seller_name.split(" ")[0]}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {l.more.map((m) => (
              <GigCard key={m.id} l={m} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
