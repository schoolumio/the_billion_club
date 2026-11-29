import { NextResponse, type NextRequest } from "next/server";
import { consumeEmailChangeToken } from "@/lib/auth/account";
import { audit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const r = await consumeEmailChangeToken(req.nextUrl.searchParams.get("token") ?? "");
  if (r.ok) await audit({ actorId: r.userId, action: "EMAIL_CHANGED", entity: "user", entityId: r.userId });
  const to = r.ok ? "/dashboard/profile?email=changed" : `/dashboard/profile?email=${r.reason === "taken" ? "taken" : "expired"}`;
  return NextResponse.redirect(new URL(to, req.url));
}
