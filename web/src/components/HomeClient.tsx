"use client";

import { ArrowRight, BadgeCheck, Lock, MessageCircle, Search, Star } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GigCard, type ListingLite } from "@/components/GigCard";
import { useSession } from "@/components/session";
import { CATS, Spinner } from "@/components/ui";
import { useApi } from "@/lib/client";

export function HomeClient({ initial }: { initial: ListingLite[] | null }) {
  const router = useRouter();
  const { me, demo } = useSession();
  const [q, setQ] = useState("");
  // Popular listings arrive with the page (server-rendered), so visitors see them before signing in.
  // If the server copy is missing, load them here and offer a retry if that fails.
  const { data, loading, error, reload } = useApi<{ listings: ListingLite[] }>(
    initial ? null : "/api/listings?sort=popular",
  );
  const listings = initial ?? data?.listings ?? null;
  const tryAs = async (role: "buyer" | "seller" | "admin") => {
    await demo(role);
    router.push(role === "admin" ? "/admin" : role === "seller" ? "/seller" : "/orders");
  };

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-700 to-brand-600 text-white">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-sun-400/20 blur-2xl" />
        <div className="absolute -bottom-32 left-10 h-80 w-80 rounded-full bg-white/10 blur-2xl" />
        <div className="relative mx-auto max-w-6xl px-4 py-16 md:py-24">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
            <BadgeCheck size={14} /> Payments held safely until you approve the work
          </p>
          <h1 className="max-w-2xl text-4xl font-black leading-tight md:text-6xl">
            Hire the best local talent in Jamaica
          </h1>
          <p className="mt-4 max-w-xl text-lg text-emerald-50/90">
            Designers, photographers, tutors, plumbers, braiders and caterers. Book in minutes, chat directly, pay only
            when you're happy.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              router.push(`/search?q=${encodeURIComponent(q)}`);
            }}
            className="mt-8 flex max-w-xl gap-2 rounded-2xl bg-white p-2 shadow-xl"
          >
            <div className="relative flex-1">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Try “logo”, “wedding photos” or “maths”"
                className="w-full rounded-xl py-3 pl-10 pr-3 text-slate-900 outline-none"
              />
            </div>
            <button className="btn-primary px-6">Search</button>
          </form>
          {!me ? (
            <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-emerald-50/80">Try the demo as</span>
              {(["buyer", "seller", "admin"] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => tryAs(r)}
                  className="rounded-full bg-white/15 px-3 py-1.5 font-semibold capitalize hover:bg-white/25"
                >
                  {r}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="mb-5 text-2xl font-bold">Browse by category</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CATS.map((c) => (
            <Link
              key={c.id}
              href={`/search?category=${c.id}`}
              className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5"
            >
              <span
                className="flex h-11 w-11 items-center justify-center rounded-xl text-white"
                style={{ background: `linear-gradient(135deg, ${c.from}, ${c.to})` }}
              >
                <c.icon size={20} />
              </span>
              <span className="font-semibold">{c.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-12">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="text-2xl font-bold">Popular right now</h2>
          <Link href="/search" className="flex items-center gap-1 text-sm font-semibold text-brand-700">
            See all <ArrowRight size={14} />
          </Link>
        </div>
        {listings ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {listings.slice(0, 8).map((l) => (
              <GigCard key={l.id} l={l} />
            ))}
          </div>
        ) : loading ? (
          <Spinner />
        ) : error ? (
          <div className="card flex flex-col items-center gap-3 p-8 text-center">
            <p className="text-slate-600">We couldn&apos;t load the popular services just now.</p>
            <button onClick={() => reload()} className="btn-primary min-h-11 px-5">
              Try again
            </button>
          </div>
        ) : null}
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-3">
          {[
            {
              icon: MessageCircle,
              title: "Chat before you book",
              text: "Ask questions and agree on the details with the seller right in Skillyard.",
            },
            {
              icon: Lock,
              title: "Your money is held safely",
              text: "You pay into escrow. The seller only gets paid when you approve the delivery.",
            },
            {
              icon: Star,
              title: "Real reviews",
              text: "Only buyers who completed an order can leave a review, so ratings mean something.",
            },
          ].map((f) => (
            <div key={f.title} className="flex gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <f.icon size={20} />
              </span>
              <div>
                <p className="font-semibold">{f.title}</p>
                <p className="mt-1 text-sm text-slate-500">{f.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
