import { HttpError, type User } from "./auth";
import { logAdmin } from "./audit";
import { one, q, runner } from "./db";
import { checkDemoRoom } from "./demo";
import { adminScope, assertMayModerate } from "./scope";

// Listings and search. Orders, conversations and the seller/admin views live in their own
// modules and are re-exported here so routes keep importing from "@/lib/market".
export { getMessages, listConversations, openConversation, sendMessage } from "./conversations";
export { adminLedger, adminOverview, adminUsers, payoutsOverview, sellerStats, setSuspended, withdraw } from "./admin";
export { BUYER_FEE, COMMISSION, createOrder, getOrder, listOrders, orderAction } from "./orders";

export type Pkg = { price: number; days: number; features: string[] };
export type Packages = { basic: Pkg; standard: Pkg; premium: Pkg };
export type PackageName = keyof Packages;

export const CATEGORIES = [
  { id: "design", name: "Design", icon: "Palette" },
  { id: "photography", name: "Photography", icon: "Camera" },
  { id: "home", name: "Home repairs", icon: "Wrench" },
  { id: "tutoring", name: "Tutoring", icon: "GraduationCap" },
  { id: "beauty", name: "Beauty", icon: "Sparkles" },
  { id: "tech", name: "Tech help", icon: "Laptop" },
  { id: "events", name: "Events and catering", icon: "UtensilsCrossed" },
  { id: "writing", name: "Writing", icon: "PenLine" },
] as const;

const parsePk = (p: unknown): Packages => (typeof p === "string" ? JSON.parse(p) : (p as Packages));

const LISTING_SELECT = `
  SELECT l.id, l.title, l.category, l.description, l.packages, l.status, l.created_at,
         u.id AS seller_id, u.name AS seller_name, u.headline AS seller_headline, u.location AS seller_location, u.color AS seller_color,
         COALESCE(r.avg, 0)::float AS rating, COALESCE(r.n, 0)::int AS review_count,
         COALESCE(o.n, 0)::int AS orders_count
  FROM listings l
  JOIN users u ON u.id = l.seller_id
  LEFT JOIN (SELECT listing_id, AVG(rating) AS avg, COUNT(*) AS n FROM reviews GROUP BY listing_id) r ON r.listing_id = l.id
  LEFT JOIN (SELECT listing_id, COUNT(*) AS n FROM orders WHERE status <> 'awaiting_payment' GROUP BY listing_id) o ON o.listing_id = l.id`;

type ListingRow = Record<string, unknown> & { packages: unknown };
export type Listing = {
  id: number;
  title: string;
  category: string;
  description: string;
  packages: Packages;
  status: string;
  created_at: string;
  seller_id: number;
  seller_name: string;
  seller_headline: string;
  seller_location: string;
  seller_color: string;
  rating: number;
  review_count: number;
  orders_count: number;
};
const shapeListing = (r: ListingRow): Listing => ({ ...(r as unknown as Listing), packages: parsePk(r.packages) });

/** Search options. Prices are J$ for the basic package; rating is the lowest average; days the longest basic delivery. */
export type SearchOptions = {
  q?: string;
  category?: string;
  sort?: string;
  sellerId?: number;
  includeHidden?: boolean;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  maxDays?: number;
};

/** Reads search filters from a query string, ignoring anything that isn't a sensible number. */
export function searchOptionsFrom(sp: URLSearchParams): SearchOptions {
  const num = (k: string, max: number) => {
    const n = Number(sp.get(k));
    return sp.get(k) && Number.isFinite(n) && n > 0 && n <= max ? n : undefined;
  };
  return {
    q: sp.get("q")?.trim().slice(0, 80) || undefined,
    category: sp.get("category") || undefined,
    sort: sp.get("sort") || undefined,
    minPrice: num("min", 10_000_000),
    maxPrice: num("max", 10_000_000),
    minRating: num("rating", 5),
    maxDays: num("days", 365),
  };
}

export async function searchListings(opts: SearchOptions) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (!opts.includeHidden) where.push("l.status = 'active' AND u.suspended = FALSE");
  if (opts.category) {
    params.push(opts.category);
    where.push(`l.category = $${params.length}`);
  }
  if (opts.sellerId) {
    params.push(opts.sellerId);
    where.push(`l.seller_id = $${params.length}`);
  }
  const basic = (field: string, cast: string) => `(l.packages->'basic'->>'${field}')::${cast}`;
  if (opts.minPrice) {
    params.push(opts.minPrice);
    where.push(`${basic("price", "int")} >= $${params.length}`);
  }
  if (opts.maxPrice) {
    params.push(opts.maxPrice);
    where.push(`${basic("price", "int")} <= $${params.length}`);
  }
  if (opts.maxDays) {
    params.push(opts.maxDays);
    where.push(`${basic("days", "int")} <= $${params.length}`);
  }
  if (opts.minRating) {
    params.push(opts.minRating);
    where.push(`COALESCE(r.avg, 0) >= $${params.length}`);
  }
  if (opts.q) {
    params.push(`%${opts.q.replace(/[\\%_]/g, "\\$&")}%`);
    where.push(
      `(l.title ILIKE $${params.length} OR l.description ILIKE $${params.length} OR u.name ILIKE $${params.length})`,
    );
  }
  const order =
    opts.sort === "price"
      ? "(l.packages->'basic'->>'price')::int ASC"
      : opts.sort === "rating"
        ? "rating DESC, review_count DESC"
        : opts.sort === "new"
          ? "l.created_at DESC"
          : "orders_count DESC, rating DESC";
  const rows = await q<ListingRow>(
    `${LISTING_SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY ${order} LIMIT 60`,
    params,
  );
  return rows.map(shapeListing);
}

export async function getListing(id: number) {
  const row = await one<ListingRow>(`${LISTING_SELECT} WHERE l.id = $1`, [id]);
  if (!row) return null;
  const reviews = await q(
    `SELECT r.rating, r.body, r.created_at, u.name, u.color FROM reviews r JOIN users u ON u.id = r.buyer_id WHERE r.listing_id = $1 ORDER BY r.created_at DESC LIMIT 20`,
    [id],
  );
  const more = await q<ListingRow>(`${LISTING_SELECT} WHERE l.seller_id = $1 AND l.id <> $2 AND l.status = 'active'`, [
    row.seller_id,
    id,
  ]);
  return { ...shapeListing(row), reviews, more: more.map(shapeListing) };
}

export async function createListing(
  u: User,
  body: { title?: string; category?: string; description?: string; packages?: Packages },
) {
  if (u.role !== "seller" && u.role !== "admin") throw new HttpError(403, "Only sellers can create listings.");
  const title = (body.title || "").trim();
  const description = (body.description || "").trim();
  if (title.length < 10) throw new HttpError(400, "Give the listing a title of at least 10 characters.");
  if (description.length < 30) throw new HttpError(400, "Describe the service in at least 30 characters.");
  if (title.length > 120) throw new HttpError(400, "Keep the title under 120 characters.");
  if (description.length > 4000) throw new HttpError(400, "Keep the description under 4,000 characters.");
  if (!CATEGORIES.some((c) => c.id === body.category)) throw new HttpError(400, "Pick a category.");
  const p = body.packages;
  for (const k of ["basic", "standard", "premium"] as const) {
    const x = p?.[k];
    if (!x || !(x.price >= 500) || !(x.days >= 1))
      throw new HttpError(400, `Set a price of at least J$500 and a delivery time for ${k}.`);
    if (x.price > 5_000_000 || x.days > 365)
      throw new HttpError(400, `Keep ${k} under J$5,000,000 and a delivery time within a year.`);
    x.price = Math.round(x.price);
    x.days = Math.round(x.days);
    x.features = (x.features || [])
      .map((f) => String(f).trim())
      .filter(Boolean)
      .slice(0, 6);
  }
  await checkDemoRoom(await runner(), u, "listings");
  const packages = { basic: p!.basic, standard: p!.standard, premium: p!.premium };
  const [r] = await q<{ id: number }>(
    "INSERT INTO listings (seller_id, title, category, description, packages) VALUES ($1,$2,$3,$4,$5) RETURNING id",
    [u.id, title, body.category, description, JSON.stringify(packages)],
  );
  return r.id;
}

/**
 * Pause, restore or (admins only) remove a listing. A seller manages their own listings; an
 * admin moderates anyone's (the demo admin only the sample sellers'), and that goes in the audit log.
 */
export async function setListingStatus(u: User, id: number, status: string) {
  if (!["active", "paused", "removed"].includes(status)) throw new HttpError(400, "Unknown status.");
  const l = await one<{ seller_id: number; seller_email: string; title: string; status: string }>(
    "SELECT l.seller_id, u.email AS seller_email, l.title, l.status FROM listings l JOIN users u ON u.id = l.seller_id WHERE l.id = $1",
    [id],
  );
  if (!l) throw new HttpError(404, "Listing not found.");
  const own = l.seller_id === u.id;
  const scope = adminScope(u);
  if (!own && !scope) throw new HttpError(403, "That isn't your listing.");
  if (!own && scope) assertMayModerate(scope, [{ email: l.seller_email }]);
  if (status === "removed" && !scope) throw new HttpError(403, "Only admins can remove listings.");
  if (l.status === "removed" && !scope) throw new HttpError(403, "Skillyard removed this listing. Contact support.");
  await q("UPDATE listings SET status = $1, status_changed_at = now() WHERE id = $2", [status, id]);
  if (!own) {
    const verb = status === "active" ? "Restored" : status === "paused" ? "Paused" : "Removed";
    await logAdmin(u, `${verb} a listing`, "listing", id, l.title);
  }
}
