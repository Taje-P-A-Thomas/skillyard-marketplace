"use client";

import { AlertTriangle, Ban, Coins, Landmark, ListChecks, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { OrderList, type OrderLite } from "@/components/OrderList";
import { useSession } from "@/components/session";
import { Avatar, Badge, cat, Spinner } from "@/components/ui";
import { ago, api, money, useApi } from "@/lib/client";

type Data = {
  totals: {
    gmv: number;
    escrow: number;
    revenue: number;
    users: number;
    sellers: number;
    listings: number;
    disputes: number;
    orders: number;
  };
  byMonth: { month: string; gmv: number; n: number }[];
  byCategory: { category: string; n: number; gmv: number }[];
  disputes: {
    id: number;
    dispute_reason: string;
    price: number;
    buyer_fee: number;
    created_at: string;
    listing_title: string;
    buyer_name: string;
    seller_name: string;
  }[];
  users: {
    id: number;
    name: string;
    email: string;
    role: string;
    color: string;
    wallet: number;
    suspended: boolean;
    listings: number;
    orders: number;
  }[];
  ledger: {
    id: number;
    order_id: number | null;
    kind: string;
    amount: number;
    note: string;
    created_at: string;
    user_name: string | null;
  }[];
  listings: {
    id: number;
    title: string;
    category: string;
    status: string;
    seller_name: string;
    orders_count: number;
  }[];
  orders: OrderLite[];
};

const TABS = ["Overview", "Disputes", "Users", "Listings", "Orders", "Ledger"] as const;

export default function Admin() {
  const { me, ready } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (ready && me?.role !== "admin") router.replace("/login?next=/admin");
  }, [ready, me, router]);
  const { data, loading, reload } = useApi<Data>(me?.role === "admin" ? "/api/admin" : null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");

  if (loading || !data) return <Spinner />;
  const t = data.totals;
  const maxMonth = Math.max(1, ...data.byMonth.map((m) => m.gmv));
  const maxCat = Math.max(1, ...data.byCategory.map((c) => c.gmv));
  const suspend = async (id: number, s: boolean) => {
    await api(`/api/admin/users/${id}`, { body: { suspended: s } });
    await reload();
  };
  const moderate = async (id: number, status: string) => {
    await api(`/api/listings/${id}`, { method: "PATCH", body: { status } });
    await reload();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
          <ShieldCheck size={20} />
        </span>
        <div>
          <p className="text-sm text-slate-500">Skillyard admin</p>
          <h1 className="text-3xl font-black">Marketplace health</h1>
        </div>
      </div>

      <div className="mt-6 flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
        {TABS.map((x) => (
          <button
            key={x}
            onClick={() => setTab(x)}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold ${tab === x ? "bg-white shadow" : "text-slate-500"}`}
          >
            {x}
            {x === "Disputes" && t.disputes ? (
              <span className="ml-1.5 rounded-full bg-red-500 px-1.5 text-xs text-white">{t.disputes}</span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === "Overview" ? (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card
              icon={<Coins size={16} />}
              label="Total sales (GMV)"
              value={money(t.gmv)}
              hint={`${t.orders} orders`}
            />
            <Card
              icon={<Landmark size={16} />}
              label="Held in escrow now"
              value={money(t.escrow)}
              hint="Released on approval"
            />
            <Card
              icon={<ListChecks size={16} />}
              label="Skillyard revenue"
              value={money(t.revenue)}
              hint="Fees and commission"
            />
            <Card
              icon={<Users size={16} />}
              label="Members"
              value={String(t.users)}
              hint={`${t.sellers} sellers · ${t.listings} live services`}
            />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-5">
              <h2 className="font-bold">Sales by month</h2>
              <div className="mt-6 flex h-48 items-end gap-3">
                {data.byMonth.map((m) => (
                  <div key={m.month} className="flex flex-1 flex-col items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500">J${Math.round(m.gmv / 1000)}k</span>
                    <div
                      className="w-full rounded-t-lg bg-gradient-to-t from-brand-600 to-brand-500"
                      style={{ height: `${(m.gmv / maxMonth) * 140 + 6}px` }}
                    />
                    <span className="text-xs text-slate-500">{m.month}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="card p-5">
              <h2 className="font-bold">Sales by category</h2>
              <div className="mt-4 space-y-3">
                {data.byCategory.map((c) => (
                  <div key={c.category}>
                    <div className="flex justify-between text-sm">
                      <span>{cat(c.category).name}</span>
                      <span className="font-semibold">{money(c.gmv)}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-slate-100">
                      <div
                        className="h-2 rounded-full"
                        style={{ width: `${(c.gmv / maxCat) * 100}%`, background: cat(c.category).to }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          {data.disputes.length ? (
            <button
              onClick={() => setTab("Disputes")}
              className="flex w-full items-center gap-3 rounded-2xl bg-red-50 p-4 text-left text-red-800"
            >
              <AlertTriangle /> {data.disputes.length} dispute{data.disputes.length > 1 ? "s" : ""} waiting for a
              decision
            </button>
          ) : null}
        </div>
      ) : null}

      {tab === "Disputes" ? (
        <div className="mt-6 space-y-3">
          {data.disputes.length ? (
            data.disputes.map((d) => (
              <Link key={d.id} href={`/orders/${d.id}`} className="card block p-4 hover:-translate-y-0.5">
                <div className="flex justify-between gap-3">
                  <p className="font-semibold">
                    Order #{d.id} · {d.listing_title}
                  </p>
                  <span className="font-semibold">{money(d.price + d.buyer_fee)} held</span>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {d.buyer_name} vs {d.seller_name} · opened {ago(d.created_at)}
                </p>
                <p className="mt-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">{d.dispute_reason}</p>
                <p className="mt-2 text-sm font-semibold text-brand-700">Review the chat and decide →</p>
              </Link>
            ))
          ) : (
            <p className="card p-6 text-sm text-slate-500">No open disputes. Nice.</p>
          )}
        </div>
      ) : null}

      {tab === "Users" ? (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-slate-400">
              <tr>
                <th className="p-3">Member</th>
                <th>Role</th>
                <th>Services</th>
                <th>Orders</th>
                <th>Wallet</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((u) => (
                <tr key={u.id} className="border-t border-slate-100">
                  <td className="flex items-center gap-2 p-3">
                    <Avatar name={u.name} color={u.color} size={28} />
                    <div>
                      <p className="font-semibold">{u.name}</p>
                      <p className="text-xs text-slate-400">{u.email}</p>
                    </div>
                  </td>
                  <td className="capitalize">{u.role}</td>
                  <td>{u.listings}</td>
                  <td>{u.orders}</td>
                  <td>{money(u.wallet)}</td>
                  <td className="pr-3 text-right">
                    {u.role !== "admin" ? (
                      <button
                        onClick={() => suspend(u.id, !u.suspended)}
                        className={u.suspended ? "btn-ghost px-3 py-1.5" : "btn-danger px-3 py-1.5"}
                      >
                        {u.suspended ? (
                          "Restore"
                        ) : (
                          <>
                            <Ban size={14} /> Suspend
                          </>
                        )}
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === "Listings" ? (
        <div className="mt-6 space-y-2">
          {data.listings.map((l) => (
            <div key={l.id} className="card flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <Link href={`/gig/${l.id}`} className="font-semibold hover:text-brand-700">
                  {l.title}
                </Link>
                <p className="text-xs text-slate-500">
                  {l.seller_name} · {cat(l.category).name} · {l.orders_count} orders
                </p>
              </div>
              <Badge status={l.status} />
              {l.status !== "active" ? (
                <button onClick={() => moderate(l.id, "active")} className="btn-ghost px-3 py-1.5">
                  Restore
                </button>
              ) : (
                <button onClick={() => moderate(l.id, "paused")} className="btn-ghost px-3 py-1.5">
                  Pause
                </button>
              )}
              {l.status !== "removed" ? (
                <button onClick={() => moderate(l.id, "removed")} className="btn-danger px-3 py-1.5">
                  Remove
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {tab === "Orders" ? (
        <div className="mt-6">
          <OrderList orders={data.orders} as="admin" />
        </div>
      ) : null}

      {tab === "Ledger" ? (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-slate-400">
              <tr>
                <th className="p-3">When</th>
                <th>Type</th>
                <th>Who</th>
                <th>Note</th>
                <th className="pr-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {data.ledger.map((g) => (
                <tr key={g.id} className="border-t border-slate-100">
                  <td className="whitespace-nowrap p-3 text-slate-500">{ago(g.created_at)}</td>
                  <td>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${g.kind === "hold" ? "bg-blue-50 text-blue-700" : g.kind === "release" ? "bg-emerald-50 text-emerald-700" : g.kind === "refund" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}
                    >
                      {g.kind}
                    </span>
                  </td>
                  <td>{g.user_name || "Skillyard"}</td>
                  <td className="text-slate-500">
                    {g.order_id ? (
                      <Link href={`/orders/${g.order_id}`} className="hover:underline">
                        #{g.order_id}
                      </Link>
                    ) : null}{" "}
                    {g.note}
                  </td>
                  <td className="pr-3 text-right font-semibold">{money(g.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

function Card({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint: string }) {
  return (
    <div className="card p-5">
      <p className="flex items-center gap-2 text-sm text-slate-500">
        {icon}
        {label}
      </p>
      <p className="mt-1 text-2xl font-black">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}
