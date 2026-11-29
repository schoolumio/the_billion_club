import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string; expired?: string; verify_error?: string }> }) {
  const { next, reset, expired, verify_error } = await searchParams;
  return (
    <>
      <h1 className="text-3xl font-medium text-navy-950">Welcome back</h1>
      <p className="mt-2 text-navy-600">Sign in to see your invite link and referrals.</p>
      {reset && <p role="status" className="mt-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Your password has been changed. Please sign in with your new password.</p>}
      {expired && !reset && <p role="status" className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">For your security, please sign in again.</p>}
      {verify_error && <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-critical">That email confirmation link didn&apos;t work — it may have expired. Sign in and request a new one from your dashboard.</p>}
      <div className="mt-8"><LoginForm next={next} /></div>
      <div className="mt-10 rounded-2xl border border-dashed border-navy-200 p-5 text-xs text-navy-600">
        <p className="font-semibold text-navy-800">Demo accounts (for testing)</p>
        <ul className="mt-2 space-y-1 font-mono">
          <li>member@demo.tbc · Demo#2026</li>
          <li>admin@demo.tbc · Admin#2026</li>
          <li>auditor@demo.tbc · Audit#2026</li>
          <li>support@demo.tbc · Support#2026</li>
        </ul>
        <p className="mt-2">Remove these accounts before any production deployment.</p>
      </div>
    </>
  );
}
