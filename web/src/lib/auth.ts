import { cookies } from "next/headers";
import { one } from "./db";
import { readToken, SessionSecretError, signToken } from "./password";

export type User = {
  id: number;
  name: string;
  email: string;
  role: "buyer" | "seller" | "admin";
  headline: string;
  location: string;
  color: string;
  wallet: number;
  suspended: boolean;
};

export const COOKIE = "sy_session";
const WEEK = 7 * 24 * 3600 * 1000;

export function newToken(uid: number) {
  return signToken({ uid, exp: Date.now() + WEEK });
}

/** Who is calling: the web app sends a cookie, the phone app sends `Authorization: Bearer <token>`. */
export async function currentUser(req?: Request): Promise<User | null> {
  let token: string | undefined;
  const auth = req?.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) token = auth.slice(7);
  if (!token) token = (await cookies()).get(COOKIE)?.value;
  const p = readToken(token);
  if (!p) return null;
  const u = await one<User>(
    "SELECT id, name, email, role, headline, location, color, wallet, suspended FROM users WHERE id = $1",
    [p.uid],
  );
  return u && !u.suspended ? u : null;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function requireUser(req: Request, role?: User["role"]) {
  const u = await currentUser(req);
  if (!u) throw new HttpError(401, "Please sign in first.");
  if (role && u.role !== role && u.role !== "admin") throw new HttpError(403, "You don't have access to that.");
  return u;
}

/** Wrap a route handler so thrown HttpErrors become clean JSON errors. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      if (e instanceof SessionSecretError) {
        console.error(e.message);
        return Response.json({ error: e.publicMessage }, { status: 503 });
      }
      console.error(e);
      return Response.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
    }
  };
}

export function sessionCookie(token: string) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${WEEK / 1000}${process.env.VERCEL ? "; Secure" : ""}`;
}
export const clearCookie = `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
