"use client";

import {
  Camera,
  GraduationCap,
  Laptop,
  Palette,
  PenLine,
  Sparkles,
  Star,
  UtensilsCrossed,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

export const CATS: { id: string; name: string; icon: LucideIcon; from: string; to: string }[] = [
  { id: "design", name: "Design", icon: Palette, from: "#34d399", to: "#047857" },
  { id: "photography", name: "Photography", icon: Camera, from: "#fbbf24", to: "#b45309" },
  { id: "home", name: "Home repairs", icon: Wrench, from: "#93c5fd", to: "#1d4ed8" },
  { id: "tutoring", name: "Tutoring", icon: GraduationCap, from: "#c4b5fd", to: "#6d28d9" },
  { id: "beauty", name: "Beauty", icon: Sparkles, from: "#f9a8d4", to: "#be185d" },
  { id: "tech", name: "Tech help", icon: Laptop, from: "#7dd3fc", to: "#0369a1" },
  { id: "events", name: "Events and catering", icon: UtensilsCrossed, from: "#fdba74", to: "#c2410c" },
  { id: "writing", name: "Writing", icon: PenLine, from: "#86efac", to: "#15803d" },
];
export const cat = (id: string) => CATS.find((c) => c.id === id) || CATS[0];

export function GigArt({
  category,
  className = "",
  size = 40,
}: {
  category: string;
  className?: string;
  size?: number;
}) {
  const c = cat(category);
  const Icon = c.icon;
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${className}`}
      style={{ background: `linear-gradient(135deg, ${c.from}, ${c.to})` }}
    >
      <div className="absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/15" />
      <div className="absolute -bottom-14 -left-8 h-32 w-32 rounded-full bg-white/10" />
      <Icon size={size} className="relative text-white drop-shadow" strokeWidth={1.8} />
    </div>
  );
}

export function Avatar({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  const parts = (name || "?").split(" ");
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ background: color, width: size, height: size, fontSize: size * 0.38 }}
    >
      {(parts[0][0] + (parts[1]?.[0] || "")).toUpperCase()}
    </div>
  );
}

export function Stars({ value, count }: { value: number; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <Star size={14} className="fill-sun-400 text-sun-400" />
      <span className="font-semibold">{value ? value.toFixed(1) : "New"}</span>
      {count !== undefined ? <span className="text-slate-500">({count})</span> : null}
    </span>
  );
}

// Colour roles: green = done (completed, active), amber = waiting on someone (delivered and
// ready to review, paused), orange = needs a decision (dispute), blue = in progress, slate =
// neutral or closed. Red is kept for errors and destructive buttons only.
const STATUS: Record<string, { label: string; cls: string }> = {
  awaiting_payment: { label: "Awaiting payment", cls: "bg-slate-100 text-slate-600" },
  in_progress: { label: "In progress", cls: "bg-blue-50 text-blue-700" },
  delivered: { label: "Delivered", cls: "bg-amber-50 text-amber-700" },
  completed: { label: "Completed", cls: "bg-emerald-50 text-emerald-700" },
  disputed: { label: "In dispute", cls: "bg-orange-100 text-orange-800" },
  refunded: { label: "Refunded", cls: "bg-slate-100 text-slate-600" },
  cancelled: { label: "Cancelled", cls: "bg-slate-100 text-slate-500" },
  active: { label: "Active", cls: "bg-emerald-50 text-emerald-700" },
  paused: { label: "Paused", cls: "bg-amber-50 text-amber-700" },
  removed: { label: "Removed", cls: "bg-slate-200 text-slate-700" },
};
export function Badge({ status }: { status: string }) {
  const s = STATUS[status] || { label: status, cls: "bg-slate-100 text-slate-600" };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>
      {s.label}
    </span>
  );
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <div className="mb-1 flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        {icon}
      </div>
      <p className="font-semibold">{title}</p>
      {children ? <div className="text-sm text-slate-500">{children}</div> : null}
    </div>
  );
}

export function Spinner() {
  return (
    <div className="mx-auto my-16 h-8 w-8 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" />
  );
}

export function ErrorBox({ message }: { message: string }) {
  return message ? <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{message}</div> : null;
}
