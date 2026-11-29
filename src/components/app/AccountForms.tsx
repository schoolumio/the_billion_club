"use client";
import { useActionState, useState } from "react";
import { AlertTriangle, Download, Loader2, Trash2 } from "lucide-react";
import { deleteAccountAction, requestEmailChangeAction, updateDetailsAction, type AccountState } from "@/lib/auth/account-actions";
import { keepValues } from "@/lib/forms";
import { NG_STATES } from "@/lib/content/states";

const f = "mt-1.5 block w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-950 focus:border-navy-900 focus:outline-none focus:ring-4 focus:ring-navy-100";
const Err = ({ e }: { e?: string[] }) => (e?.length ? <p className="mt-1 text-xs font-medium text-critical">{e[0]}</p> : null);
const Done = ({ s }: { s: AccountState }) => (
  <>
    {s.error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-critical">{s.error}</p>}
    {s.message && <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{s.message}</p>}
    {s.demoLink && <a href={s.demoLink} className="mt-2 inline-flex rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white">Open confirmation link (demo account — email not set up)</a>}
  </>
);
const Btn = ({ pending, children, tone = "navy" }: { pending: boolean; children: React.ReactNode; tone?: "navy" | "red" }) => (
  <button disabled={pending} className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-60 ${tone === "red" ? "bg-critical text-white hover:bg-red-700" : "bg-navy-950 text-white hover:bg-navy-800"}`}>
    {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}{children}
  </button>
);

export function DetailsForm({ fullName, phone, state, marketing }: { fullName: string; phone: string; state: string; marketing: boolean }) {
  const [s, act, pending] = useActionState<AccountState, FormData>(updateDetailsAction, {});
  const fe = s.fieldErrors ?? {};
  return (
    <form action={act} onSubmit={keepValues(act)} className="space-y-4" noValidate>
      <label className="block text-sm font-medium text-navy-800">Full name<input name="fullName" defaultValue={fullName} autoComplete="name" className={f} /><Err e={fe.fullName} /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-navy-800">Phone<input name="phone" type="tel" defaultValue={phone} autoComplete="tel" className={f} /><Err e={fe.phone} /></label>
        <label className="block text-sm font-medium text-navy-800">State<select name="state" defaultValue={state} className={f}><option value="" disabled>Select…</option>{NG_STATES.map((x) => <option key={x}>{x}</option>)}</select><Err e={fe.state} /></label>
      </div>
      <label className="flex items-start gap-3 text-sm text-navy-800"><input type="checkbox" name="marketingConsent" defaultChecked={marketing} className="mt-0.5 h-4 w-4 accent-[#0d1b2b]" /><span>Send me TBC news by email or SMS<span className="block text-xs text-navy-500">Important account and security emails are always sent.</span></span></label>
      <Btn pending={pending}>Save changes</Btn>
      <Done s={s} />
    </form>
  );
}

export function EmailChangeForm({ current, pending: pendingEmail }: { current: string; pending: string | null }) {
  const [s, act, pending] = useActionState<AccountState, FormData>(requestEmailChangeAction, {});
  const fe = s.fieldErrors ?? {};
  return (
    <form action={act} onSubmit={keepValues(act)} className="space-y-4" noValidate>
      <p className="text-sm text-navy-600">Current email: <strong className="text-navy-950">{current}</strong></p>
      {pendingEmail && !s.ok && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">Waiting for you to confirm <strong>{pendingEmail}</strong>. Check that inbox, or request again below.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-navy-800">New email<input name="newEmail" type="email" autoComplete="email" className={f} /><Err e={fe.newEmail} /></label>
        <label className="block text-sm font-medium text-navy-800">Your password<input name="password" type="password" autoComplete="current-password" className={f} /><Err e={fe.password} /></label>
      </div>
      <Btn pending={pending}>Send confirmation link</Btn>
      <Done s={s} />
    </form>
  );
}

export function DownloadData() {
  const [clicked, setClicked] = useState(false);
  return (
    <div>
      <a href="/api/me/export" download onClick={() => setClicked(true)} className="inline-flex items-center gap-2 rounded-full border border-navy-200 bg-white px-5 py-2.5 text-sm font-semibold text-navy-900 hover:bg-mist"><Download className="h-4 w-4" aria-hidden />Download my data</a>
      {clicked && <p role="status" className="mt-2 text-xs text-navy-500">Your download should start in a moment. Keep the file somewhere private — it contains your personal details.</p>}
    </div>
  );
}

export function DeleteAccountForm({ twoStep }: { twoStep: boolean }) {
  const [open, setOpen] = useState(false);
  const [s, act, pending] = useActionState<AccountState, FormData>(deleteAccountAction, {});
  const fe = s.fieldErrors ?? {};
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-full border border-red-200 px-5 py-2.5 text-sm font-semibold text-critical hover:bg-red-50"><Trash2 className="h-4 w-4" aria-hidden />Delete my account…</button>;
  return (
    <form action={act} onSubmit={keepValues(act)} className="space-y-4 rounded-2xl border border-red-200 bg-red-50/50 p-4" noValidate>
      <p className="flex gap-2 text-sm text-red-900"><AlertTriangle className="h-5 w-5 shrink-0" aria-hidden /><span><strong>This can&apos;t be undone.</strong> You&apos;ll lose your place in the founding community, your invite link will stop working, and your referrals will no longer count towards you.</span></p>
      <label className="block text-sm font-medium text-navy-800">Type <strong>DELETE</strong> to confirm<input name="confirm" autoComplete="off" className={f} /><Err e={fe.confirm} /></label>
      <label className="block text-sm font-medium text-navy-800">Your password<input name="password" type="password" autoComplete="current-password" className={f} /><Err e={fe.password} /></label>
      {twoStep && <label className="block text-sm font-medium text-navy-800">Code from your authenticator app<input name="code" inputMode="numeric" autoComplete="one-time-code" className={f} /><Err e={fe.code} /></label>}
      <div className="flex flex-wrap items-center gap-3">
        <Btn pending={pending} tone="red">Permanently delete my account</Btn>
        <button type="button" onClick={() => setOpen(false)} className="text-sm font-medium text-navy-600 hover:text-navy-950">Cancel</button>
      </div>
      <Done s={s} />
    </form>
  );
}
