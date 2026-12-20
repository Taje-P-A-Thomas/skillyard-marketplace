import { handle, HttpError, requireUser } from "@/lib/auth";
import { getListing, setListingStatus } from "@/lib/market";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const l = await getListing(Number((await ctx.params).id));
  if (!l) throw new HttpError(404, "Listing not found.");
  return Response.json({ listing: l });
});

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  const { status } = await req.json().catch(() => ({}));
  await setListingStatus(user, Number((await ctx.params).id), String(status));
  return Response.json({ ok: true });
});
