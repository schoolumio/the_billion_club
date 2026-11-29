import { CheckCircle2, Circle, Clock } from "lucide-react";
import { requirePermission } from "@/lib/auth/session";
import { getMember } from "@/lib/db/queries";
import { PageTitle, Panel, Pill, fmtDate } from "@/components/app/ui";
import { one } from "@/lib/db";
import { DeleteAccountForm, DetailsForm, DownloadData, EmailChangeForm } from "@/components/app/AccountForms";

export default async function Profile({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const s = await requirePermission("member:dashboard");
  const m = await getMember(s.sub);
  if (!m) return null;
  const extra = await one<{ pending_email: string | null; marketing_consent: boolean; two_step: boolean }>(`SELECT pending_email, marketing_consent, totp_enabled_at IS NOT NULL AS two_step FROM users WHERE id = $1`, [s.sub]);
  const emailResult = (await searchParams).email;
  const v = m.verification;
  const steps = [
    { t: "Account created", d: fmtDate(m.created_at), done: true },
    { t: "Contact details confirmed", d: "Email and phone", done: v !== "unverified" },
    { t: "Identity verification (NIN / BVN)", d: "Via licensed identity partner — integration pending approval", done: v === "verified", current: v === "pending" },
    { t: "Eligibility review", d: "Rules awaiting regulatory approval", done: false },
  ];
  return (
    <>
      <PageTitle eyebrow="Account" title="Profile & privacy" lead="Your details, your verification progress, and control over your personal data." />
      {emailResult === "changed" && <p role="status" className="mb-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Your email address has been changed.</p>}
      {emailResult === "expired" && <p role="alert" className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">That confirmation link has expired or was already used. Request a new one below.</p>}
      {emailResult === "taken" && <p role="alert" className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-critical">That email address is now used by another account, so it wasn&apos;t changed.</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Member profile">
          <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
            {[["Full name", m.full_name], ["Member number", m.member_no], ["Email", m.email], ["Phone", m.phone ?? "—"], ["State", m.state ?? "—"], ["Member since", fmtDate(m.created_at)], ["Last sign-in", fmtDate(m.last_login_at)]].map(([k, val]) => (
              <div key={k}><dt className="text-xs uppercase tracking-wider text-navy-500">{k}</dt><dd className="mt-1 break-words font-medium text-navy-950">{val}</dd></div>
            ))}
            <div><dt className="text-xs uppercase tracking-wider text-navy-500">Account status</dt><dd className="mt-1"><Pill value={m.status} /></dd></div>
          </dl>
          <p className="mt-6 text-xs text-navy-500">After launch, changing details that were checked against your ID may need re-verification.</p>
        </Panel>
        <Panel title={<span className="flex items-center gap-2">Verification status <Pill value={v} /></span>}>
          <ol className="space-y-5">
            {steps.map((st) => (
              <li key={st.t} className="flex gap-3">
                {st.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-good" aria-hidden /> : st.current ? <Clock className="h-5 w-5 shrink-0 text-warning" aria-hidden /> : <Circle className="h-5 w-5 shrink-0 text-navy-200" aria-hidden />}
                <div><p className="text-sm font-medium text-navy-950">{st.t} <span className="sr-only">{st.done ? "(complete)" : st.current ? "(in progress)" : "(not started)"}</span></p><p className="text-xs text-navy-500">{st.d}</p></div>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      <h2 id="privacy" className="mb-4 mt-10 scroll-mt-24 font-sans text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-navy-500">Your data &amp; privacy</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Edit your details" description="Keep your information correct and up to date.">
          <DetailsForm fullName={m.full_name} phone={m.phone ?? ""} state={m.state ?? ""} marketing={!!extra?.marketing_consent} />
        </Panel>
        <Panel title="Change your email" description="We'll send a link to your new address. Nothing changes until you click it.">
          <EmailChangeForm current={m.email} pending={extra?.pending_email ?? null} />
        </Panel>
        <Panel title="Download your data" description="A file with everything we hold about you: your details, invitations, payments, support requests, emails and account activity.">
          <DownloadData />
        </Panel>
        <Panel title="Delete your account" description="Erases your personal details for good. Records the law requires us to keep, such as payment and security logs, are kept without your name.">
          {s.role === "member" ? <DeleteAccountForm twoStep={!!extra?.two_step} /> : <p className="text-sm text-navy-600">Staff accounts are closed by an admin from <strong>Staff &amp; access</strong>.</p>}
        </Panel>
      </div>
      <p className="mt-6 text-xs text-navy-500">These rights come from the Nigeria Data Protection Act 2023. You can also contact us through Help &amp; support, or complain to the Nigeria Data Protection Commission. See our <a href="/privacy" className="underline">privacy notice</a>.</p>
    </>
  );
}
