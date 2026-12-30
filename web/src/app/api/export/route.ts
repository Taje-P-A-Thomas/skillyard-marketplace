import { handle, requireUser } from "@/lib/auth";
import { exportMine } from "@/lib/export";

/** GET /api/export: everything Skillyard keeps about the signed-in member, as a JSON download. */
export const GET = handle(async (req: Request) => {
  const user = await requireUser(req);
  const data = await exportMine(user);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="skillyard-my-data-${data.exported_at.slice(0, 10)}.json"`,
      "cache-control": "no-store",
    },
  });
});
