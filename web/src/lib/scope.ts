import { HttpError, type User } from "./auth";

// Who the admin panel works for, and what the shared demo admin may touch.
//
// Anyone can sign in as the demo admin with one tap, so its admin powers are sandboxed: it
// sees marketplace totals, but real members (anyone who signed up themselves) appear without
// their name or email, and it can only act on the sample accounts' users, listings, orders
// and chats. A real admin is an account listed in ADMIN_EMAILS on the server.

/** Sample accounts use these made-up domains; sign-up refuses them. */
export const isDemoEmail = (email: string) => /@(skillyard|buyers)\.demo$/i.test(email.trim());

/** Emails that get the full admin panel, from ADMIN_EMAILS (comma-separated). */
export function adminEmails(env: Record<string, string | undefined> = process.env): Set<string> {
  return new Set(
    (env.ADMIN_EMAILS || "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

export type AdminScope = "full" | "demo";

/** "full" for a real admin, "demo" for the shared demo admin, null for everyone else. */
export function adminScope(u: Pick<User, "role" | "email">): AdminScope | null {
  if (u.role !== "admin") return null;
  return isDemoEmail(u.email) ? "demo" : "full";
}

/** A person as the admin panel shows them: real members are anonymised for the demo admin. */
export function shownName(scope: AdminScope, p: { id: number; name: string; email: string }) {
  return scope === "full" || isDemoEmail(p.email) ? p.name : `Member #${p.id}`;
}

/** Throws unless this admin may act on something belonging to every one of these people. */
export function assertMayModerate(scope: AdminScope, people: { email: string }[]) {
  if (scope === "demo" && people.some((p) => !isDemoEmail(p.email)))
    throw new HttpError(
      403,
      "The demo admin can only act on the sample accounts. Real members are looked after by the Skillyard team.",
    );
}
