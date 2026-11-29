import { getSession, clientIp } from "@/lib/auth/session";
import { buildDataExport } from "@/lib/auth/account";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { one } from "@/lib/db";

export const runtime = "nodejs";

/** "Download my data" — right of access / portability (NDPA 2023). */
export async function GET() {
  const s = await getSession();
  if (!s) return new Response("Please sign in", { status: 401 });
  const live = await one<{ status: string }>(`SELECT status FROM users WHERE id = $1`, [s.sub]);
  if (!live || live.status !== "active") return new Response("Please sign in", { status: 401 });
  if (!rateLimit(`export:${s.sub}`, 5, 60 * 60_000).ok) return new Response("You've downloaded your data several times recently. Please try again later.", { status: 429 });
  const data = await buildDataExport(s.sub);
  if (!data) return new Response("Not found", { status: 404 });
  await audit({ actorId: s.sub, actorEmail: s.email, action: "DATA_EXPORTED", entity: "user", entityId: s.sub, ip: await clientIp() });
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="tbc-my-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
