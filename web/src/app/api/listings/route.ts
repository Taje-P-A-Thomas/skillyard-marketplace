import { handle, requireUser } from "@/lib/auth";
import { createListing, searchListings, searchOptionsFrom } from "@/lib/market";

export const GET = handle(async (req: Request) => {
  // ?q=&category=&sort=popular|rating|price|new&min=&max=&rating=&days=
  return Response.json({ listings: await searchListings(searchOptionsFrom(new URL(req.url).searchParams)) });
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser(req);
  const id = await createListing(user, await req.json().catch(() => ({})));
  return Response.json({ id });
});
