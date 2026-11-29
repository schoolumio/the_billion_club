"use client";
import { useActionState, useState } from "react";
import { Check, Copy, Loader2, MailPlus } from "lucide-react";
import { changeRoleAction, inviteStaffAction, resendInviteAction, resetStaffTwoStepAction, setStaffActiveAction, type StaffState } from "@/lib/auth/staff-actions";
import { keepValues } from "@/lib/forms";

const f = "mt-1.5 block w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm focus:border-navy-900 focus:outline-none focus:ring-4 focus:ring-navy-100";
const small = "inline-flex items-center gap-1.5 rounded-lg border border-navy-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-800 hover:bg-mist disabled:opacity-60";

function Result({ state }: { state: StaffState }) {
  const [copied, setCopied] = useState(false);
  if (state.error) return <p role="alert" className="mt-2 text-xs font-medium text-critical">{state.error}</p>;
  if (!state.message) return null;
  return (
    <div role="status" className={`mt-2 rounded-xl p-3 text-xs ${state.link ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`}>
      <p>{state.message}</p>
      {state.link && (
        <div className="mt-2 flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded bg-white px-2 py-1 font-mono text-[0.7rem]">{state.link}</code>
          <button type="button" className={small} onClick={async () => { try { await navigator.clipboard.writeText(state.link!); } catch {} setCopied(true); }}>{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copied ? "Copied" : "Copy"}</button>
        </div>
      )}
    </div>
  );
}

export function InviteStaffForm() {
  const [state, action, pending] = useActionState<StaffState, FormData>(inviteStaffAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValues(action)} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-navy-800">Full name<input name="fullName" className={f} />{fe.fullName && <span className="mt-1 block text-xs text-critical">{fe.fullName[0]}</span>}</label>
        <label className="block text-sm font-medium text-navy-800">Work email<input name="email" type="email" className={f} />{fe.email && <span className="mt-1 block text-xs text-critical">{fe.email[0]}</span>}</label>
      </div>
      <label className="block text-sm font-medium text-navy-800">Role
        <select name="role" defaultValue="support" className={f}>
          <option value="support">Support — help members, review sign-ups, post news</option>
          <option value="auditor">Auditor — view-only access to money, risk and logs</option>
          <option value="admin">Admin — full access, including staff and settings</option>
        </select>
      </label>
      <button disabled={pending} className="inline-flex items-center gap-2 rounded-full bg-navy-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailPlus className="h-4 w-4" />}Send invitation
      </button>
      <Result state={state} />
    </form>
  );
}

export function StaffRowControls({ id, role, active, twoStep, pendingInvite, isSelf }: { id: string; role: string; active: boolean; twoStep: boolean; pendingInvite: boolean; isSelf: boolean }) {
  const [rs, roleAct, rp] = useActionState<StaffState, FormData>(changeRoleAction, {});
  const [as, activeAct, ap] = useActionState<StaffState, FormData>(setStaffActiveAction, {});
  const [ts, tsAct, tp] = useActionState<StaffState, FormData>(resetStaffTwoStepAction, {});
  const [is, inviteAct, ip] = useActionState<StaffState, FormData>(resendInviteAction, {});
  if (isSelf) return <p className="text-xs text-navy-400">This is you. Another admin can change your access.</p>;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <form action={roleAct} onSubmit={keepValues(roleAct)} className="flex items-center gap-1.5">
          <input type="hidden" name="id" value={id} />
          <select name="role" defaultValue={role} aria-label="Role" className="rounded-lg border border-navy-200 px-2 py-1.5 text-xs">
            <option value="admin">Admin</option><option value="support">Support</option><option value="auditor">Auditor</option>
          </select>
          <button disabled={rp} className={small}>Save role</button>
        </form>
        <form action={activeAct} onSubmit={keepValues(activeAct)}>
          <input type="hidden" name="id" value={id} /><input type="hidden" name="activate" value={active ? "0" : "1"} />
          <button disabled={ap} className={`${small} ${active ? "text-critical" : "text-good"}`}>{active ? "Deactivate" : "Reactivate"}</button>
        </form>
        {twoStep && <form action={tsAct} onSubmit={keepValues(tsAct)}><input type="hidden" name="id" value={id} /><button disabled={tp} className={small}>Reset two-step</button></form>}
        {pendingInvite && <form action={inviteAct} onSubmit={keepValues(inviteAct)}><input type="hidden" name="id" value={id} /><button disabled={ip} className={small}>Resend invitation</button></form>}
      </div>
      <Result state={rs.message || rs.error ? rs : as.message || as.error ? as : ts.message || ts.error ? ts : is} />
    </div>
  );
}
