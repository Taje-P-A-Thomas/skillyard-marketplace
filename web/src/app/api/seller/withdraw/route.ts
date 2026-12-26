import { handle, requireUser } from "@/lib/auth";
import { withdraw } from "@/lib/market";

export const POST = handle(async (req: Request) =>
  Response.json({ amount: await withdraw(await requireUser(req, "seller")) }),
);
