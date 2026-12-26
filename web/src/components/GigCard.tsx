"use client";

import Link from "next/link";
import { money } from "@/lib/client";
import { Avatar, GigArt, Stars } from "./ui";

export type ListingLite = {
  id: number;
  title: string;
  category: string;
  status: string;
  packages: { basic: { price: number; days: number } };
  seller_name: string;
  seller_color: string;
  seller_location: string;
  rating: number;
  review_count: number;
};

export function GigCard({ l }: { l: ListingLite }) {
  return (
    <Link href={`/gig/${l.id}`} className="card group overflow-hidden transition hover:-translate-y-0.5">
      <GigArt category={l.category} className="h-36" />
      <div className="space-y-2 p-4">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Avatar name={l.seller_name} color={l.seller_color} size={22} />
          <span className="font-semibold text-slate-700">{l.seller_name}</span>
          <span>· {l.seller_location}</span>
        </div>
        <p className="line-clamp-2 min-h-[2.75rem] font-semibold leading-snug group-hover:text-brand-700">{l.title}</p>
        <div className="flex items-center justify-between pt-1">
          <Stars value={l.rating} count={l.review_count} />
          <span className="text-sm text-slate-500">
            From <b className="text-slate-900">{money(l.packages.basic.price)}</b>
          </span>
        </div>
      </div>
    </Link>
  );
}
