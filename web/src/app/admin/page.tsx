"use client";

import { AlertTriangle, Coins, Landmark, ListChecks, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AuditTab,
  LedgerTab,
  ListingsTab,
  PayoutsTab,
  Stat as Card,
  UsersTab,
  type AdminListing,
  type AdminUser,
  type AuditEntry,
  type LedgerLine,
  type Payouts,
} from "@/components/AdminTabs";
import { OrderList, type OrderLite } from "@/components/OrderList";
import { useSession } from "@/components/session";
import { cat, ErrorBox, Spinner } from "@/components/ui";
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
    actionable: boolean;
  }[];
  users: AdminUser[];
  ledger: LedgerLine[];
  listings: AdminListing[];
  payouts: Payouts;
  audit: AuditEntry[];
  scope: "full" | "demo";
  orders: OrderLite[];
};

const TABS = ["Overview", "Disputes", "Users", "Listings", "Orders", "Payouts", "Ledger", "Audit log"] as const;

export default function Admin() {
  const { me, ready } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (ready && me?.role !== "admin") router.replace("/login?next=/admin");
  }, [ready, me, router]);
  const { data, loading, error, reload } = useApi<Data>(me?.role === "admin" ? "/api/admin" : null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [actionError, setActionError] = useState("");

  if (error && !data)
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <ErrorBox message={error} />
        <button className="btn-ghost mt-4" onClick={() => reload()}>
          Try again
        </button>
      </div>
    );
  if (loading || !data) return <Spinner />;
  const t = data.totals;
  const maxMonth = Math.max(1, ...data.byMonth.map((m) => m.gmv));
  const maxCat = Math.max(1, ...data.byCategory.map((c) => c.gmv));
  const run = async (step: () => Promise<unknown>) => {
    setActionError("");
    try {
      await step();
      await reload();
    } catch (e) {
      setActionError((e as Error).message);
    }
  };
  const suspend = (id: number, s: boolean) => run(() => api(`/api/admin/users/${id}`, { body: { suspended: s } }));
  const moderate = (id: number, status: string) =>
    run(() => api(`/api/listings/${id}`, { method: "PATCH", body: { status } }));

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
      {data.scope === "demo" ? (
        <p className="mt-4 rounded-xl bg-slate-100 px-4 py-2.5 text-sm text-slate-700">
          Demo admin: you can act on the sample accounts. Real members show without their name or email, and only the
          Skillyard team can act on them. Sample changes are put back after an hour.
        </p>
      ) : null}
      {actionError ? (
        <div className="mt-4" role="alert">
          <ErrorBox message={actionError} />
        </div>
      ) : null}

      <div className="mt-6 flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
        {TABS.map((x) => (
          <button
            key={x}
            onClick={() => setTab(x)}
            className={`min-h-11 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold ${tab === x ? "bg-white shadow" : "text-slate-600"}`}
            aria-pressed={tab === x}
          >
            {x}
            {x === "Disputes" && t.disputes ? (
              <span className="ml-1.5 rounded-full bg-orange-100 px-1.5 text-xs text-orange-900">{t.disputes}</span>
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
              className="flex w-full items-center gap-3 rounded-2xl bg-orange-50 p-4 text-left text-orange-900 ring-1 ring-orange-200"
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
              <Link
                key={d.id}
                href={d.actionable ? `/orders/${d.id}` : "#"}
                aria-disabled={!d.actionable}
                onClick={(e) => (d.actionable ? null : e.preventDefault())}
                className="card block p-4 hover:-translate-y-0.5"
              >
                <div className="flex justify-between gap-3">
                  <p className="font-semibold">
                    Order #{d.id} · {d.listing_title}
                  </p>
                  <span className="font-semibold">{money(d.price + d.buyer_fee)} held</span>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {d.buyer_name} vs {d.seller_name} · opened {ago(d.created_at)}
                </p>
                {d.actionable ? (
                  <>
                    <p className="mt-2 rounded-xl bg-orange-50 p-3 text-sm text-orange-900">{d.dispute_reason}</p>
                    <p className="mt-2 text-sm font-semibold text-brand-700">Review the chat and decide →</p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">
                    Between real members: the Skillyard team decides this one.
                  </p>
                )}
              </Link>
            ))
          ) : (
            <p className="card p-6 text-sm text-slate-500">No open disputes. Nice.</p>
          )}
        </div>
      ) : null}

      {tab === "Users" ? <UsersTab users={data.users} suspend={suspend} /> : null}

      {tab === "Listings" ? <ListingsTab listings={data.listings} moderate={moderate} /> : null}

      {tab === "Orders" ? (
        <div className="mt-6">
          <OrderList orders={data.orders} as="admin" />
        </div>
      ) : null}

      {tab === "Payouts" ? <PayoutsTab p={data.payouts} /> : null}

      {tab === "Ledger" ? <LedgerTab ledger={data.ledger} /> : null}

      {tab === "Audit log" ? <AuditTab audit={data.audit} /> : null}
    </div>
  );
}
