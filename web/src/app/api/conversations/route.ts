import { handle, requireUser } from "@/lib/auth";
import { listConversations, openConversation } from "@/lib/market";

export const GET = handle(async (req: Request) =>
  Response.json({ conversations: await listConversations(await requireUser(req)) }),
);

export const POST = handle(async (req: Request) => {
  const user = await requireUser(req);
  const { listingId } = await req.json().catch(() => ({}));
  return Response.json({ id: await openConversation(user, Number(listingId)) });
});
