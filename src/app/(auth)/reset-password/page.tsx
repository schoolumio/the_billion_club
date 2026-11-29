import type { Metadata } from "next";
import Link from "next/link";
import { LinkIcon } from "lucide-react";
import { ResetPasswordForm } from "@/components/auth/forms";
import { checkResetToken } from "@/lib/auth/reset";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = ((await searchParams).token ?? "").slice(0, 200);
  const check = await checkResetToken(token).catch(() => ({ ok: false as const, reason: "invalid" as const }));

  if (!check.ok) {
    return (
      <>
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><LinkIcon className="h-6 w-6" aria-hidden /></span>
        <h1 className="mt-5 text-3xl font-medium text-navy-950">{check.reason === "expired" ? "This link has expired" : "This link doesn't work any more"}</h1>
        <p className="mt-2 text-navy-600">
          {check.reason === "expired"
            ? "Links expire to keep your account safe."
            : "Reset links can only be used once, and a newer link cancels older ones."}{" "}
          Request a new one and use the most recent email. If this was a staff invitation, ask your admin to send a new one.
        </p>
        <Link href="/forgot-password" className="mt-8 flex w-full items-center justify-center rounded-full bg-navy-950 px-6 py-3.5 text-sm font-semibold text-white hover:bg-navy-800">Send me a new link</Link>
        <p className="mt-4 text-center text-sm text-navy-600"><Link href="/login" className="font-semibold text-navy-950 underline-offset-2 hover:underline">Back to sign in</Link></p>
      </>
    );
  }

  return (
    <>
      <h1 className="text-3xl font-medium text-navy-950">{check.kind === "invite" ? "Welcome to the team" : "Choose a new password"}</h1>
      <p className="mt-2 text-navy-600">Hi {check.firstName}, {check.kind === "invite" ? "set a password to activate your staff account" : "set a new password"} for <strong className="text-navy-900">{check.email}</strong>.{check.kind === "invite" && " After signing in, you'll set up two-step sign-in with your phone."}</p>
      <div className="mt-8"><ResetPasswordForm token={token} /></div>
    </>
  );
}
