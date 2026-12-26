import { handle, requireUser } from "@/lib/auth";
import { createListing, searchListings } from "@/lib/market";

export const GET = handle(async (req: Request) => {
  const u = new URL(req.url).searchParams;
  return Response.json({
    listings: await searchListings({
      q: u.get("q") || undefined,
      category: u.get("category") || undefined,
      sort: u.get("sort") || undefined,
    }),
  });
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser(req);
  const id = await createListing(user, await req.json().catch(() => ({})));
  return Response.json({ id });
});
