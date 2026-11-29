import { ShieldAlert } from "lucide-react";
import { requirePermission } from "@/lib/auth/session";
import { mfaStatus } from "@/lib/auth/mfa";
import { PageTitle, Panel, fmtDate } from "@/components/app/ui";
import { TwoStepSetup } from "@/components/app/TwoStepSetup";

export default async function Security({ searchParams }: { searchParams: Promise<{ required?: string }> }) {
  const s = await requirePermission("member:dashboard");
  const st = await mfaStatus(s.sub);
  const sp = await searchParams;
  return (
    <>
      <PageTitle eyebrow="Account" title="Security" lead="Keep your account safe with two-step sign-in." />
      {sp.required && !st.enabled && (
        <p role="alert" className="mb-6 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden /><span><strong>Staff accounts must use two-step sign-in</strong> before opening the admin area. It takes about two minutes.</span>
        </p>
      )}
      <Panel title="Two-step sign-in" description={st.enabled && st.enabledAt ? `On since ${fmtDate(st.enabledAt)}` : st.required ? "Required for your account" : "Optional, but strongly recommended"}>
        <TwoStepSetup enabled={st.enabled} required={st.required} recoveryLeft={st.recoveryLeft} email={s.email} nextHref={st.isStaff ? "/admin" : "/dashboard/security"} />
      </Panel>
      <Panel className="mt-6" title="Password">
        <p className="text-sm text-navy-600">To change your password, sign out and use <strong>“Forgot password?”</strong> on the sign-in page. Changing it signs you out on every device.</p>
      </Panel>
    </>
  );
}
