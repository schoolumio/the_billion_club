import { clsx } from "clsx";
import { KeyRound, ShieldCheck, ShieldOff, Users } from "lucide-react";
import { requirePermission } from "@/lib/auth/session";
import { query } from "@/lib/db";
import { DemoTag, EmptyState, PageTitle, Panel, Pill, fmtDate } from "@/components/app/ui";
import { InviteStaffForm, StaffRowControls } from "@/components/app/StaffForms";

const ROLE: Record<string, { label: string; cls: string }> = {
  admin: { label: "Admin", cls: "bg-navy-950 text-gold-300" },
  support: { label: "Support", cls: "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-200" },
  auditor: { label: "Auditor", cls: "bg-violet-50 text-violet-800 ring-1 ring-inset ring-violet-200" },
};

export default async function Staff() {
  const s = await requirePermission("admin:staff");
  const staff = await query<{ id: string; full_name: string; email: string; role: string; status: string; is_demo: boolean; totp_enabled_at: Date | null; last_login_at: Date | null; invited_at: Date | null; inviter: string | null; created_at: Date }>(`
    SELECT u.id, u.full_name, u.email, u.role, u.status, u.is_demo, u.totp_enabled_at, u.last_login_at, u.invited_at, i.full_name inviter, u.created_at
    FROM users u LEFT JOIN users i ON i.id = u.invited_by
    WHERE u.role <> 'member'
    ORDER BY CASE u.role WHEN 'admin' THEN 0 WHEN 'support' THEN 1 ELSE 2 END, u.full_name`);
  const admins = staff.filter((x) => x.role === "admin" && x.status === "active").length;

  return (
    <>
      <PageTitle eyebrow="Settings" title="Staff & access" lead="Invite team members, choose what they can do, and keep access secure. Every change is recorded in the activity log." />
      <div className="grid gap-6 xl:grid-cols-[1fr_1.5fr]">
        <div className="space-y-6">
          <Panel title="Invite a team member" description="They'll get an email with a link to set their own password. You never see or share passwords.">
            <InviteStaffForm />
          </Panel>
          <Panel title="Who can do what">
            <ul className="space-y-3 text-sm text-navy-700">
              <li><span className={clsx("mr-2 rounded-full px-2 py-0.5 text-[0.68rem] font-semibold", ROLE.admin.cls)}>Admin</span>Everything, including staff, settings, money and referral rewards.</li>
              <li><span className={clsx("mr-2 rounded-full px-2 py-0.5 text-[0.68rem] font-semibold", ROLE.support.cls)}>Support</span>Members, support desk, news &amp; opportunities, waitlist and referral review (view).</li>
              <li><span className={clsx("mr-2 rounded-full px-2 py-0.5 text-[0.68rem] font-semibold", ROLE.auditor.cls)}>Auditor</span>View-only: money, rewards, fraud &amp; compliance, activity log.</li>
            </ul>
            <p className="mt-4 flex gap-2 rounded-xl bg-mist p-3 text-xs text-navy-600"><KeyRound className="h-4 w-4 shrink-0 text-gold-700" aria-hidden />All staff must turn on two-step sign-in (an authenticator app) before they can open the admin area. Sample demo accounts are exempt.</p>
          </Panel>
        </div>

        <Panel title={`Team (${staff.length})`} description={`${admins} active admin${admins === 1 ? "" : "s"}. There must always be at least one.`}>
          {staff.length === 0 ? <EmptyState icon={<Users className="h-5 w-5" />} title="No staff yet" /> : (
            <ul className="divide-y divide-navy-50">
              {staff.map((m) => {
                const pendingInvite = !!m.invited_at && !m.last_login_at;
                return (
                  <li key={m.id} className={clsx("py-4 first:pt-0", m.status !== "active" && "opacity-70")}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-medium text-navy-950">
                          {m.full_name}
                          <span className={clsx("rounded-full px-2 py-0.5 text-[0.68rem] font-semibold", ROLE[m.role]?.cls)}>{ROLE[m.role]?.label ?? m.role}</span>
                          {m.status !== "active" && <Pill value="suspended" />}
                          {m.is_demo && <DemoTag />}
                        </p>
                        <p className="truncate text-sm text-navy-500">{m.email}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-navy-500">
                          {m.totp_enabled_at ? <span className="inline-flex items-center gap-1 font-semibold text-good"><ShieldCheck className="h-3.5 w-3.5" aria-hidden />Two-step on</span>
                            : <span className="inline-flex items-center gap-1 font-semibold text-warning"><ShieldOff className="h-3.5 w-3.5" aria-hidden />Two-step not set up{m.is_demo ? " (demo — exempt)" : ""}</span>}
                          <span>{pendingInvite ? `Invitation pending · sent ${fmtDate(m.invited_at)}` : m.last_login_at ? `Last signed in ${fmtDate(m.last_login_at)}` : "Never signed in"}</span>
                          {m.inviter && <span>Invited by {m.inviter}</span>}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3">
                      <StaffRowControls id={m.id} role={m.role} active={m.status === "active"} twoStep={!!m.totp_enabled_at} pendingInvite={pendingInvite} isSelf={m.id === s.sub} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
