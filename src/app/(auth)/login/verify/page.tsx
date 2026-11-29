import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { ShieldCheck } from "lucide-react";
import { TwoStepForm } from "@/components/auth/forms";
import { MFA_COOKIE, verifyMfaTicket } from "@/lib/auth/jwt";

export const metadata: Metadata = { title: "Two-step sign-in", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function VerifyTwoStep() {
  const ticket = await verifyMfaTicket((await cookies()).get(MFA_COOKIE)?.value);
  if (!ticket) {
    return (
      <>
        <h1 className="text-3xl font-medium text-navy-950">Please sign in again</h1>
        <p className="mt-2 text-navy-600">For your security, the second step must be completed within 5 minutes of entering your password.</p>
        <Link href="/login" className="mt-8 flex w-full items-center justify-center rounded-full bg-navy-950 px-6 py-3.5 text-sm font-semibold text-white hover:bg-navy-800">Back to sign in</Link>
      </>
    );
  }
  return (
    <>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold-50 text-gold-700"><ShieldCheck className="h-6 w-6" aria-hidden /></span>
      <h1 className="mt-5 text-3xl font-medium text-navy-950">One more step</h1>
      <p className="mt-2 text-navy-600">Open your authenticator app and enter the code for The Billionaire Circle.</p>
      <div className="mt-8"><TwoStepForm /></div>
    </>
  );
}
