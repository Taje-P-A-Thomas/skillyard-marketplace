"use client";

import { Ban, Landmark, Wallet } from "lucide-react";
import Link from "next/link";
import { Avatar, Badge, cat } from "./ui";
import { ago, money } from "@/lib/client";

// The admin panel's tables (src/app/admin/page.tsx). Rows the sandboxed demo admin may not
// act on (real members) show without buttons.

export type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  color: string;
  wallet: number;
  suspended: boolean;
  listings: number;
  orders: number;
  manageable: boolean;
};
export type AdminListing = {
  id: number;
  title: string;
  category: string;
  status: string;
  seller_name: string;
  orders_count: number;
  manageable: boolean;
};
export type LedgerLine = {
  id: number;
  order_id: number | null;
  kind: string;
  amount: number;
  note: string;
  created_at: string;
  user_name: string | null;
};
export type Payouts = {
  waiting: number;
  sellers_waiting: number;
  paid_30d: number;
  paid_all: number;
  top: { id: number; name: string; wallet: number }[];
  recent: { id: number; name: string; amount: number; created_at: string }[];
};
export type AuditEntry = {
  id: number;
  action: string;
  target_type: "user" | "listing" | "order";
  target_id: number;
  note: string;
  created_at: string;
  admin_name: string;
};

const TH = "text-left text-xs uppercase text-slate-500";
const realOnly = <span className="text-xs text-slate-500">Real member</span>;

export function UsersTab({ users, suspend }: { users: AdminUser[]; suspend: (id: number, s: boolean) => void }) {
  return (
    <div className="card mt-6 overflow-x-auto">
      <table className="w-full text-sm">
        <thead className={TH}>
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
          {users.map((u) => (
            <tr key={u.id} className="border-t border-slate-100">
              <td className="flex items-center gap-2 p-3">
                <Avatar name={u.name} color={u.color} size={28} />
                <div>
                  <p className="font-semibold">
                    {u.name} {u.suspended ? <Badge status="paused" /> : null}
                  </p>
                  {u.email ? <p className="text-xs text-slate-500">{u.email}</p> : null}
                </div>
              </td>
              <td className="capitalize">{u.role}</td>
              <td>{u.listings}</td>
              <td>{u.orders}</td>
              <td>{money(u.wallet)}</td>
              <td className="pr-3 text-right">
                {u.role === "admin" ? null : !u.manageable ? (
                  realOnly
                ) : (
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
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ListingsTab({
  listings,
  moderate,
}: {
  listings: AdminListing[];
  moderate: (id: number, status: string) => void;
}) {
  return (
    <div className="mt-6 space-y-2">
      {listings.map((l) => (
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
          {!l.manageable ? (
            realOnly
          ) : (
            <>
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
            </>
          )}
        </div>
      ))}
    </div>
  );
}

const KIND: Record<string, string> = {
  hold: "bg-blue-50 text-blue-700",
  release: "bg-emerald-50 text-emerald-700",
  payout: "bg-emerald-50 text-emerald-700",
  refund: "bg-slate-200 text-slate-700",
  fee: "bg-slate-100 text-slate-600",
};

export function LedgerTab({ ledger }: { ledger: LedgerLine[] }) {
  return (
    <div className="card mt-6 overflow-x-auto">
      <table className="w-full text-sm">
        <thead className={TH}>
          <tr>
            <th className="p-3">When</th>
            <th>Type</th>
            <th>Who</th>
            <th>Note</th>
            <th className="pr-3 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {ledger.map((g) => (
            <tr key={g.id} className="border-t border-slate-100">
              <td className="whitespace-nowrap p-3 text-slate-500">{ago(g.created_at)}</td>
              <td>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${KIND[g.kind] ?? KIND.fee}`}>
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
  );
}

export function PayoutsTab({ p }: { p: Payouts }) {
  return (
    <div className="mt-6 space-y-6">
      <p className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm text-slate-700">
        Sandbox only: payouts are recorded in the ledger, no real money leaves Skillyard.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          icon={<Wallet size={16} />}
          label="Waiting in sellers' wallets"
          value={money(p.waiting)}
          hint={`${p.sellers_waiting} sellers`}
        />
        <Stat
          icon={<Landmark size={16} />}
          label="Paid out, last 30 days"
          value={money(p.paid_30d)}
          hint="Demo bank transfers"
        />
        <Stat icon={<Landmark size={16} />} label="Paid out, all time" value={money(p.paid_all)} hint="Since launch" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-bold">Largest wallets</h2>
          {p.top.length ? (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {p.top.map((s) => (
                <li key={s.id} className="flex justify-between py-2">
                  <span>{s.name}</span>
                  <b>{money(s.wallet)}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">Every wallet is empty.</p>
          )}
        </div>
        <div className="card p-5">
          <h2 className="font-bold">Latest payouts</h2>
          {p.recent.length ? (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {p.recent.map((r) => (
                <li key={r.id} className="flex justify-between gap-3 py-2">
                  <span className="min-w-0 flex-1 truncate">{r.name}</span>
                  <span className="text-xs text-slate-500">{ago(r.created_at)}</span>
                  <b className="text-emerald-700">{money(r.amount)}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No payouts yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function AuditTab({ audit }: { audit: AuditEntry[] }) {
  if (!audit.length) return <p className="card mt-6 p-6 text-sm text-slate-500">No admin actions yet.</p>;
  return (
    <div className="card mt-6 divide-y divide-slate-100">
      {audit.map((a) => (
        <div key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-4 text-sm">
          <b>{a.admin_name}</b>
          <span className="flex-1">
            {a.action}{" "}
            {a.target_type === "order" ? (
              <Link href={`/orders/${a.target_id}`} className="text-brand-700 hover:underline">
                order #{a.target_id}
              </Link>
            ) : a.target_type === "listing" ? (
              <Link href={`/gig/${a.target_id}`} className="text-brand-700 hover:underline">
                listing #{a.target_id}
              </Link>
            ) : null}
            {a.note ? <span className="text-slate-500"> · {a.note}</span> : null}
          </span>
          <span className="text-xs text-slate-500">{ago(a.created_at)}</span>
        </div>
      ))}
    </div>
  );
}

export function Stat({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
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
