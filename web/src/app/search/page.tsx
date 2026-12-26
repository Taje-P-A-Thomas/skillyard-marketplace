"use client";

import { SearchX } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { GigCard, type ListingLite } from "@/components/GigCard";
import { CATS, Empty, Spinner } from "@/components/ui";
import { useApi } from "@/lib/client";

function SearchInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(sp.get("q") || "");
  const category = sp.get("category") || "";
  const sort = sp.get("sort") || "popular";
  useEffect(() => setQ(sp.get("q") || ""), [sp]);
  const params = new URLSearchParams({
    ...(sp.get("q") ? { q: sp.get("q")! } : {}),
    ...(category ? { category } : {}),
    sort,
  });
  const { data, loading } = useApi<{ listings: ListingLite[] }>(`/api/listings?${params}`);
  const go = (next: Record<string, string>) => {
    const p = new URLSearchParams(sp.toString());
    Object.entries(next).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    router.push(`/search?${p}`);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go({ q });
        }}
        className="flex gap-2"
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search services" className="input" />
        <button className="btn-primary">Search</button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          onClick={() => go({ category: "" })}
          className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 ${!category ? "bg-slate-900 text-white ring-slate-900" : "bg-white ring-slate-200"}`}
        >
          All
        </button>
        {CATS.map((c) => (
          <button
            key={c.id}
            onClick={() => go({ category: c.id === category ? "" : c.id })}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 ${category === c.id ? "bg-slate-900 text-white ring-slate-900" : "bg-white ring-slate-200"}`}
          >
            {c.name}
          </button>
        ))}
      </div>
      <div className="mt-6 flex items-center justify-between">
        <p className="text-sm text-slate-500">{loading ? "Searching…" : `${data?.listings.length || 0} services`}</p>
        <select value={sort} onChange={(e) => go({ sort: e.target.value })} className="input w-auto" aria-label="Sort">
          <option value="popular">Most booked</option>
          <option value="rating">Top rated</option>
          <option value="price">Lowest price</option>
          <option value="new">Newest</option>
        </select>
      </div>
      {loading ? (
        <Spinner />
      ) : data?.listings.length ? (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {data.listings.map((l) => (
            <GigCard key={l.id} l={l} />
          ))}
        </div>
      ) : (
        <Empty icon={<SearchX />} title="No services match that yet">
          Try a broader word, or browse all categories.
        </Empty>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <SearchInner />
    </Suspense>
  );
}
