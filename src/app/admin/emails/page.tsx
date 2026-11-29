import { CheckCircle2, Mail, MailWarning, XCircle } from "lucide-react";
import { requirePermission } from "@/lib/auth/session";
import { query, one } from "@/lib/db";
import { emailDeliveryConfigured, emailFrom } from "@/lib/mailer";
import { sendTestEmailAction } from "@/lib/referrals/admin-actions";
import { EmptyState, PageTitle, Panel, Pill, Stat, Table, fmtDateTime, td } from "@/components/app/ui";
import { RefreshButton } from "@/components/app/AdminForms";

const TEMPLATE: Record<string, string> = { verify_email: "Confirm email", password_reset: "Password reset", password_changed: "Password changed", test: "Test email" };

export default async function Emails() {
  const s = await requirePermission("admin:emails");
  const on = emailDeliveryConfigured();
  const [stats, rows] = await Promise.all([
    one<{ sent: string; failed: string; logged: string }>(`SELECT count(*) FILTER (WHERE status='sent') sent, count(*) FILTER (WHERE status='failed') failed, count(*) FILTER (WHERE status IN ('logged')) logged FROM email_outbox WHERE created_at > now() - interval '7 days'`),
    query<{ id: string; to_email: string; subject: string; template: string | null; provider: string; status: string; error: string | null; created_at: Date }>(`SELECT id, to_email, subject, template, provider, status, error, created_at FROM email_outbox ORDER BY id DESC LIMIT 50`),
  ]);

  return (
    <>
      <PageTitle eyebrow="Settings" title="Email" lead="Confirmation, password-reset and security emails sent to members." />

      {on ? (
        <div className="mb-6 flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden />
          <div><p className="font-semibold">Email delivery is on</p><p className="mt-1">Emails are sent through Resend from <strong>{emailFrom()}</strong>.</p></div>
        </div>
      ) : (
        <div className="mb-6 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <MailWarning className="h-5 w-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">Email delivery is off — real members can&apos;t confirm their email or reset their password</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>Create a free account at <strong>resend.com</strong> and add your domain <strong>thebillionairecircle.club</strong> (Resend shows the DNS records to add).</li>
              <li>Create an API key in Resend.</li>
              <li>In Vercel → Settings → Environment Variables, add <code className="rounded bg-white px-1">RESEND_API_KEY</code> and <code className="rounded bg-white px-1">EMAIL_FROM</code> (e.g. <em>The Billionaire Circle &lt;hello@thebillionairecircle.club&gt;</em>), then redeploy.</li>
            </ol>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Sent (7 days)" value={Number(stats?.sent ?? 0)} icon={<CheckCircle2 className="h-4 w-4 text-good" />} />
        <Stat label="Failed (7 days)" value={Number(stats?.failed ?? 0)} hint="See errors below" icon={<XCircle className="h-4 w-4 text-critical" />} />
        <Stat label="Logged only (7 days)" value={Number(stats?.logged ?? 0)} hint="Recorded while delivery was off" icon={<Mail className="h-4 w-4 text-gold-700" />} />
      </div>

      <Panel className="mt-6" title="Send a test email" description={`Sends a branded test email to your own address (${s.email}).`}>
        <RefreshButton action={sendTestEmailAction} label="Send test email" />
      </Panel>

      <Panel className="mt-6" title="Recent emails" description="Newest first. One-time links are removed before anything is saved here.">
        {rows.length === 0 ? <EmptyState icon={<Mail className="h-5 w-5" />} title="No emails yet" body="Emails appear here as members join and reset passwords." /> : (
          <Table head={["Sent", "To", "Email", "Status", "Details"]} minWidth={760}>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className={`${td} whitespace-nowrap text-navy-600`}>{fmtDateTime(r.created_at)}</td>
                <td className={td}>{r.to_email}</td>
                <td className={td}>{TEMPLATE[r.template ?? ""] ?? r.subject}</td>
                <td className={td}><Pill value={r.status} /></td>
                <td className={`${td} max-w-xs text-xs text-navy-500`}>{r.status === "logged" ? "Not sent — delivery was off" : r.status === "sent" ? "Delivered to Resend" : r.error}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </>
  );
}
