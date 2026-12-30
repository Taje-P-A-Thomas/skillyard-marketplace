"use client";

import { Download, LayoutDashboard, LogOut, MessageCircle, Package, Search, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useSession } from "./session";
import { Avatar } from "./ui";

export function Nav() {
  const { me, ready, logout, demo } = useSession();
  const path = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState("");

  const links = !me
    ? []
    : me.role === "admin"
      ? [{ href: "/admin", label: "Admin", icon: ShieldCheck }]
      : me.role === "seller"
        ? [
            { href: "/seller", label: "Dashboard", icon: LayoutDashboard },
            { href: "/messages", label: "Inbox", icon: MessageCircle },
          ]
        : [
            { href: "/orders", label: "Orders", icon: Package },
            { href: "/messages", label: "Inbox", icon: MessageCircle },
          ];

  const switchTo = async (role: "buyer" | "seller" | "admin") => {
    setMenu(false);
    await demo(role);
    router.push(role === "admin" ? "/admin" : role === "seller" ? "/seller" : "/orders");
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 font-black tracking-tight text-brand-700">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
            <Store size={18} />
          </span>
          <span className="text-xl">skillyard</span>
        </Link>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            router.push(`/search?q=${encodeURIComponent(q)}`);
          }}
          className="relative hidden flex-1 md:block"
        >
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find a designer, plumber, tutor…"
            className="input pl-9"
          />
        </form>
        <nav className="ml-auto flex items-center gap-1">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold ${path.startsWith(l.href) ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100"}`}
            >
              <l.icon size={16} /> <span className="hidden sm:inline">{l.label}</span>
            </Link>
          ))}
          {!ready ? null : me ? (
            <div className="relative">
              <button
                onClick={() => setMenu(!menu)}
                className="ml-1 flex items-center gap-2 rounded-full p-1 pr-3 hover:bg-slate-100"
                aria-label="Account menu"
              >
                <Avatar name={me.name} color={me.color} size={32} />
                <span className="hidden text-sm font-semibold sm:inline">{me.name.split(" ")[0]}</span>
              </button>
              {menu ? (
                <div className="card absolute right-0 mt-2 w-64 p-2 text-sm" onMouseLeave={() => setMenu(false)}>
                  <div className="px-3 py-2">
                    <p className="font-semibold">{me.name}</p>
                    <p className="text-xs capitalize text-slate-500">{me.role} account</p>
                  </div>
                  <p className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Try another view
                  </p>
                  {(["buyer", "seller", "admin"] as const)
                    .filter((r) => r !== me.role)
                    .map((r) => (
                      <button
                        key={r}
                        onClick={() => switchTo(r)}
                        className="block w-full rounded-lg px-3 py-2 text-left capitalize hover:bg-slate-50"
                      >
                        Switch to demo {r}
                      </button>
                    ))}
                  <a
                    href="/api/export"
                    download
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-slate-50"
                  >
                    <Download size={14} /> Download my data
                  </a>
                  <button
                    onClick={async () => {
                      setMenu(false);
                      await logout();
                      router.push("/");
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-slate-700 hover:bg-slate-100"
                  >
                    <LogOut size={14} /> Sign out
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <Link href="/login" className="btn-primary ml-1">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
