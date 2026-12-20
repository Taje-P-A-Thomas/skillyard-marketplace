import { currentUser, handle } from "@/lib/auth";

export const GET = handle(async (req: Request) => Response.json({ user: await currentUser(req) }));
