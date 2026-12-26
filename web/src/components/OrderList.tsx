"use client";

import Link from "next/link";
import { Avatar, Badge, GigArt } from "./ui";
import { ago, money } from "@/lib/client";

export type OrderLite = {
  id: number;
  status: string;
  package: string;
  price: number;
  buyer_fee: number;
  created_at: string;
  listing_title: string;
  category: string;
  buyer_name: string;
  buyer_color: string;
  seller_name: string;
  seller_color: string;
};

export function OrderList({ orders, as }: { orders: OrderLite[]; as: "buyer" | "seller" | "admin" }) {
  return (
    <div className="space-y-3">
      {orders.map((o) => {
        const who = as === "buyer" ? { n: o.seller_name, c: o.seller_color } : { n: o.buyer_name, c: o.buyer_color };
        return (
          <Link
            key={o.id}
            href={`/orders/${o.id}`}
            className="card flex items-center gap-4 p-3 transition hover:-translate-y-0.5"
          >
            <GigArt category={o.category} className="h-16 w-16 shrink-0 rounded-xl" size={24} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{o.listing_title}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
                <Avatar name={who.n} color={who.c} size={18} /> {who.n} ·{" "}
                <span className="capitalize">{o.package}</span> · {ago(o.created_at)}
              </p>
            </div>
            <div className="text-right">
              <Badge status={o.status} />
              <p className="mt-1 text-sm font-semibold">{money(as === "seller" ? o.price : o.price + o.buyer_fee)}</p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
