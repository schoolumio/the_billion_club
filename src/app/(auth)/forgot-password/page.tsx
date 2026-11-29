import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Forgot your password?", robots: { index: false } };

export default function ForgotPassword() {
  return (
    <>
      <h1 className="text-3xl font-medium text-navy-950">Forgot your password?</h1>
      <p className="mt-2 text-navy-600">No problem. Enter the email you joined with and we&apos;ll send you a link to choose a new one.</p>
      <div className="mt-8"><ForgotPasswordForm /></div>
      <p className="mt-10 rounded-2xl bg-mist p-4 text-xs leading-relaxed text-navy-600">We will never ask for your password, PIN or OTP by phone, WhatsApp or email. If someone does, it&apos;s a scam.</p>
    </>
  );
}
