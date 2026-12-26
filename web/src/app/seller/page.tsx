"use client";

import { Pause, Play, Plus, Star, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { OrderList, type OrderLite } from "@/components/OrderList";
import { useSession } from "@/components/session";
import { Badge, GigArt, Spinner } from "@/components/ui";
import { api, money, useApi } from "@/lib/client";

type Data = {
  stats: {
    earned: number;
    pending: number;
    active: number;
    completed: number;
    wallet: number;
    rating: number;
    reviews: number;
  };
  listings: {
    id: number;
    title: string;
    category: string;
    status: string;
    packages: { basic: { price: number } };
    orders_count: number;
    rating: number;
  }[];
  orders: OrderLite[];
};

export default function Seller() {
  const { me, ready, refresh } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (ready && (!me || (me.role !== "seller" && me.role !== "admin"))) router.replace("/login?next=/seller");
  }, [ready, me, router]);
  const { data, loading, reload } = useApi<Data>(me?.role === "seller" ? "/api/seller" : null);
  const [msg, setMsg] = useState("");

  if (loading || !data) return <Spinner />;
  const s = data.stats;
  const todo = data.orders.filter((o) => o.status === "in_progress" || o.status === "disputed");
  const waiting = data.orders.filter((o) => o.status === "delivered");
  const withdraw = async () => {
    const r = await api<{ amount: number }>("/api/seller/withdraw", { method: "POST" });
    setMsg(`${money(r.amount)} is on its way to your bank (demo).`);
    await reload();
    await refresh();
  };
  const toggle = async (id: number, status: string) => {
    await api(`/api/listings/${id}`, { method: "PATCH", body: { status: status === "active" ? "paused" : "active" } });
    await reload();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Seller dashboard</p>
          <h1 className="text-3xl font-black">Hi, {me?.name.split(" ")[0]}</h1>
        </div>
        <Link href="/seller/new" className="btn-primary">
          <Plus size={16} /> New service
        </Link>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card bg-gradient-to-br from-brand-700 to-brand-500 p-5 text-white">
          <p className="flex items-center gap-2 text-sm text-emerald-50">
            <Wallet size={16} /> Available to withdraw
          </p>
          <p className="mt-1 text-3xl font-black">{money(s.wallet)}</p>
          <button
            onClick={withdraw}
            disabled={!s.wallet}
            className="mt-3 rounded-lg bg-white/20 px-3 py-1.5 text-sm font-semibold hover:bg-white/30 disabled:opacity-50"
          >
            Withdraw
          </button>
        </div>
        <Stat
          label="Held in escrow for you"
          value={money(s.pending)}
          hint={`${s.active} active order${s.active === 1 ? "" : "s"}`}
        />
        <Stat label="Earned all time" value={money(s.earned)} hint={`${s.completed} completed`} />
        <Stat
          label="Rating"
          value={s.rating ? s.rating.toFixed(2) : "New"}
          hint={`${s.reviews} reviews`}
          icon={<Star size={16} className="fill-sun-400 text-sun-400" />}
        />
      </div>
      {msg ? <p className="mt-4 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-900">{msg}</p> : null}

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 font-bold">Needs your work ({todo.length})</h2>
          {todo.length ? (
            <OrderList orders={todo} as="seller" />
          ) : (
            <p className="card p-5 text-sm text-slate-500">Nothing to deliver right now.</p>
          )}
          {waiting.length ? (
            <>
              <h2 className="mb-3 mt-8 font-bold">Waiting on the buyer ({waiting.length})</h2>
              <OrderList orders={waiting} as="seller" />
            </>
          ) : null}
        </section>
        <section>
          <h2 className="mb-3 font-bold">Your services</h2>
          <div className="space-y-3">
            {data.listings.map((l) => (
              <div key={l.id} className="card flex items-center gap-3 p-3">
                <GigArt category={l.category} className="h-14 w-14 shrink-0 rounded-xl" size={22} />
                <div className="min-w-0 flex-1">
                  <Link href={`/gig/${l.id}`} className="line-clamp-1 font-semibold hover:text-brand-700">
                    {l.title}
                  </Link>
                  <p className="text-xs text-slate-500">
                    From {money(l.packages.basic.price)} · {l.orders_count} orders
                  </p>
                </div>
                <Badge status={l.status} />
                {l.status !== "removed" ? (
                  <button
                    onClick={() => toggle(l.id, l.status)}
                    className="btn-ghost px-2.5"
                    aria-label={l.status === "active" ? "Pause" : "Resume"}
                  >
                    {l.status === "active" ? <Pause size={16} /> : <Play size={16} />}
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-10">
        <h2 className="mb-3 font-bold">All orders</h2>
        <OrderList orders={data.orders} as="seller" />
      </section>
    </div>
  );
}

function Stat({ label, value, hint, icon }: { label: string; value: string; hint: string; icon?: React.ReactNode }) {
  return (
    <div className="card p-5">
      <p className="flex items-center gap-2 text-sm text-slate-500">
        {icon}
        {label}
      </p>
      <p className="mt-1 text-3xl font-black">{value}</p>
      <p className="mt-1 text-sm text-slate-500">{hint}</p>
    </div>
  );
}
