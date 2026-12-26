"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CATS, ErrorBox, GigArt } from "@/components/ui";
import { api } from "@/lib/client";

type Tier = { price: string; days: string; features: string };
const blank = (price: string, days: string, features: string): Tier => ({ price, days, features });

export default function NewListing() {
  const router = useRouter();
  const [title, setTitle] = useState("I will ");
  const [category, setCategory] = useState("design");
  const [description, setDescription] = useState("");
  const [tiers, setTiers] = useState<Record<"basic" | "standard" | "premium", Tier>>({
    basic: blank("5000", "2", "One item\n1 revision"),
    standard: blank("12000", "4", "Three items\n2 revisions"),
    premium: blank("25000", "7", "Full package\nUnlimited revisions"),
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      const packages = Object.fromEntries(
        Object.entries(tiers).map(([k, t]) => [
          k,
          { price: Number(t.price), days: Number(t.days), features: t.features.split("\n") },
        ]),
      );
      const { id } = await api<{ id: number }>("/api/listings", { body: { title, category, description, packages } });
      router.push(`/gig/${id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-black">New service</h1>
      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_260px]">
        <div className="card space-y-4 p-5">
          <div>
            <label className="label">Title</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={90} />
          </div>
          <div>
            <label className="label">Category</label>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              className="input"
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What do buyers get, and what makes you good at it?"
            />
          </div>
        </div>
        <div className="card overflow-hidden self-start">
          <GigArt category={category} className="h-32" />
          <p className="line-clamp-3 p-4 text-sm font-semibold">{title}</p>
        </div>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {(["basic", "standard", "premium"] as const).map((k) => (
          <div key={k} className="card space-y-3 p-4">
            <p className="font-bold capitalize">{k}</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Price (J$)</label>
                <input
                  className="input"
                  inputMode="numeric"
                  value={tiers[k].price}
                  onChange={(e) =>
                    setTiers({ ...tiers, [k]: { ...tiers[k], price: e.target.value.replace(/\D/g, "") } })
                  }
                />
              </div>
              <div>
                <label className="label">Days</label>
                <input
                  className="input"
                  inputMode="numeric"
                  value={tiers[k].days}
                  onChange={(e) =>
                    setTiers({ ...tiers, [k]: { ...tiers[k], days: e.target.value.replace(/\D/g, "") } })
                  }
                />
              </div>
            </div>
            <div>
              <label className="label">What's included (one per line)</label>
              <textarea
                className="input"
                rows={3}
                value={tiers[k].features}
                onChange={(e) => setTiers({ ...tiers, [k]: { ...tiers[k], features: e.target.value } })}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 space-y-3">
        <ErrorBox message={err} />
        <button onClick={save} disabled={busy} className="btn-primary px-6 py-3">
          {busy ? "Publishing…" : "Publish service"}
        </button>
      </div>
    </div>
  );
}
