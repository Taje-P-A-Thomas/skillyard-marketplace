"use client";

import { ShieldCheck, ShoppingBag, Store } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useSession } from "@/components/session";
import { ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/client";

function LoginInner() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const { demo, refresh } = useSession();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "buyer" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const after = (role: string) =>
    router.push(next || (role === "admin" ? "/admin" : role === "seller" ? "/seller" : "/"));
  const tryAs = async (role: "buyer" | "seller" | "admin") => {
    setBusy(true);
    try {
      await demo(role);
      after(role);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await api(mode === "in" ? "/api/auth/login" : "/api/auth/signup", { body: form });
      await refresh();
      const me = await api<{ user: { role: string } }>("/api/me");
      after(me.user.role);
    } catch (e2) {
      setErr((e2 as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 md:grid-cols-2">
      <div className="card p-6">
        <h1 className="text-2xl font-black">{mode === "in" ? "Welcome back" : "Join Skillyard"}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {mode === "in"
            ? "Sign in to book services and chat with sellers."
            : "Create an account to hire or to sell your skills."}
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "up" ? (
            <>
              <div>
                <label className="label">Name</label>
                <input
                  className="input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(["buyer", "seller"] as const).map((r) => (
                  <button
                    type="button"
                    key={r}
                    onClick={() => setForm({ ...form, role: r })}
                    className={`rounded-xl p-3 text-sm font-semibold ring-1 ${form.role === r ? "bg-brand-50 text-brand-700 ring-brand-500" : "ring-slate-200"}`}
                  >
                    {r === "buyer" ? "I want to hire" : "I want to sell"}
                  </button>
                ))}
              </div>
            </>
          ) : null}
          <div>
            <label className="label">Email</label>
            <input
              className="input"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Password</label>
            <input
              className="input"
              type="password"
              autoComplete={mode === "in" ? "current-password" : "new-password"}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <ErrorBox message={err} />
          <button disabled={busy} className="btn-primary w-full py-3">
            {mode === "in" ? "Sign in" : "Create account"}
          </button>
        </form>
        <button
          onClick={() => {
            setMode(mode === "in" ? "up" : "in");
            setErr("");
          }}
          className="mt-4 w-full text-center text-sm font-semibold text-brand-700"
        >
          {mode === "in" ? "New here? Create an account" : "Already have an account? Sign in"}
        </button>
      </div>

      <div className="rounded-3xl bg-gradient-to-br from-brand-900 to-brand-600 p-6 text-white">
        <h2 className="text-xl font-bold">Just looking around?</h2>
        <p className="mt-1 text-sm text-emerald-50/90">
          Jump into a sample account. Each one has orders, chats and money in escrow already set up.
        </p>
        <div className="mt-6 space-y-3">
          {[
            {
              role: "buyer" as const,
              icon: ShoppingBag,
              title: "Maya, a buyer",
              text: "Approve a delivered logo, chat, leave a review",
            },
            {
              role: "seller" as const,
              icon: Store,
              title: "Dwayne, a seller",
              text: "Deliver work, answer an inquiry, see earnings",
            },
            {
              role: "admin" as const,
              icon: ShieldCheck,
              title: "Skillyard admin",
              text: "Resolve a dispute, moderate, see the escrow ledger",
            },
          ].map((d) => (
            <button
              key={d.role}
              disabled={busy}
              onClick={() => tryAs(d.role)}
              className="flex w-full items-center gap-3 rounded-2xl bg-white/10 p-4 text-left transition hover:bg-white/20"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                <d.icon size={20} />
              </span>
              <span>
                <span className="block font-semibold">{d.title}</span>
                <span className="text-sm text-emerald-50/80">{d.text}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Login() {
  return (
    <Suspense fallback={<Spinner />}>
      <LoginInner />
    </Suspense>
  );
}
