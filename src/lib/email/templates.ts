/**
 * Branded transactional emails. Pure functions (no I/O) so they can be tested.
 * Every email has a plain-text version for apps that don't show HTML.
 * Layout uses tables + inline styles because many email apps ignore CSS.
 */
export interface EmailMessage { template: string; subject: string; text: string; html: string }

const NAVY = "#0d1b2b";
const GOLD = "#d4af37";

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function layout(o: { preheader: string; heading: string; paragraphs: string[]; button?: { label: string; url: string }; note?: string }): string {
  const p = (t: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#1f3050;">${t}</p>`;
  const btn = o.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="border-radius:999px;background:${GOLD};">
         <a href="${esc(o.button.url)}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:700;color:${NAVY};text-decoration:none;border-radius:999px;">${esc(o.button.label)}</a>
       </td></tr></table>
       <p style="margin:0 0 20px;font-size:13px;line-height:1.5;color:#64799a;">Button not working? Copy this link into your browser:<br><a href="${esc(o.button.url)}" style="color:#40557a;word-break:break-all;">${esc(o.button.url)}</a></p>`
    : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(o.heading)}</title></head>
<body style="margin:0;padding:0;background:#f4f6f9;font-family:Helvetica,Arial,sans-serif;">
<span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden;">${esc(o.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9;padding:24px 12px;"><tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;">
    <tr><td style="background:${NAVY};padding:24px 28px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="width:44px;height:44px;border:3px solid ${GOLD};border-radius:999px;text-align:center;vertical-align:middle;font-family:Georgia,serif;font-weight:700;font-size:14px;color:${GOLD};">TBC</td>
        <td style="padding-left:14px;">
          <div style="font-family:Georgia,serif;font-weight:700;font-size:17px;letter-spacing:1px;color:${GOLD};">THE BILLIONAIRE CIRCLE</div>
          <div style="font-size:10px;letter-spacing:2px;color:#ffffff;padding-top:4px;">TOGETHER, WE BUILD BILLIONAIRES.</div>
        </td></tr></table>
    </td></tr>
    <tr><td style="padding:32px 28px 12px;">
      <h1 style="margin:0 0 20px;font-family:Georgia,serif;font-size:26px;line-height:1.25;color:${NAVY};font-weight:600;">${esc(o.heading)}</h1>
      ${o.paragraphs.map(p).join("")}
      ${btn}
      ${o.note ? `<p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#64799a;">${o.note}</p>` : ""}
    </td></tr>
    <tr><td style="padding:20px 28px 28px;border-top:1px solid #e4e9f1;">
      <p style="margin:0 0 8px;font-size:12px;line-height:1.6;color:#64799a;"><strong style="color:#1f3050;">Stay safe:</strong> we will never ask for your password, PIN or OTP, or ask you to pay into a personal account.</p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#98a8c1;">The Billionaire Circle is pre-launch. Joining is free and is not an investment.</p>
    </td></tr>
  </table>
</td></tr></table></body></html>`;
}

const textFooter = "\n\n—\nStay safe: we will never ask for your password, PIN or OTP, or ask you to pay into a personal account.\nThe Billionaire Circle is pre-launch. Joining is free and is not an investment.";

export function verifyEmail(o: { firstName: string; link: string }): EmailMessage {
  const subject = "Confirm your email to secure your place";
  return {
    template: "verify_email",
    subject,
    text: `Hi ${o.firstName},\n\nWelcome to The Billionaire Circle founding community! Confirm your email to secure your place:\n${o.link}\n\nThis link expires in 48 hours. If you didn't sign up, you can ignore this email.${textFooter}`,
    html: layout({
      preheader: "One click to secure your place in the founding community.",
      heading: `Welcome, ${o.firstName}!`,
      paragraphs: ["You're one step away from securing your place in The Billionaire Circle founding community.", "Confirm your email, then start inviting the people you trust with your personal link."],
      button: { label: "Confirm my email", url: o.link },
      note: "This link expires in 48 hours. If you didn't sign up, you can safely ignore this email.",
    }),
  };
}

export function passwordReset(o: { firstName: string; link: string; minutes: number }): EmailMessage {
  return {
    template: "password_reset",
    subject: "Reset your password",
    text: `Hi ${o.firstName},\n\nWe got a request to reset your password. Choose a new one here (works once, expires in ${o.minutes} minutes):\n${o.link}\n\nIf you didn't ask for this, ignore this email — your password won't change.${textFooter}`,
    html: layout({
      preheader: `Choose a new password. This link expires in ${o.minutes} minutes.`,
      heading: "Reset your password",
      paragraphs: [`Hi ${esc(o.firstName)}, we got a request to reset your password.`, `The button below works once and expires in ${o.minutes} minutes.`],
      button: { label: "Choose a new password", url: o.link },
      note: "Didn't ask for this? Ignore this email — your password won't change.",
    }),
  };
}

export function passwordChanged(o: { firstName: string }): EmailMessage {
  return {
    template: "password_changed",
    subject: "Your password was changed",
    text: `Hi ${o.firstName},\n\nYour password was just changed and you've been signed out on all devices.\n\nIf this wasn't you, contact us immediately through Help & support.${textFooter}`,
    html: layout({
      preheader: "You've been signed out on all devices.",
      heading: "Your password was changed",
      paragraphs: [`Hi ${esc(o.firstName)}, your password was just changed and you've been signed out on all devices.`, "<strong>If this wasn't you</strong>, contact us immediately through Help &amp; support in your dashboard."],
    }),
  };
}

export function testEmail(o: { name: string }): EmailMessage {
  return {
    template: "test",
    subject: "Test email from The Billionaire Circle",
    text: `Hi ${o.name},\n\nThis is a test email. If you're reading it, email delivery is working.${textFooter}`,
    html: layout({ preheader: "Email delivery is working.", heading: "It works!", paragraphs: [`Hi ${esc(o.name)}, this is a test email from your admin dashboard.`, "If you're reading it, email delivery is set up correctly."] }),
  };
}

/** Remove one-time links (tokens) before anything is stored in the email log. */
export function redactSecrets(s: string): string {
  return s.replace(/([?&]token=)[A-Za-z0-9_\-.~%]+/g, "$1[removed]");
}

const ROLE_WORDS: Record<string, string> = { admin: "an administrator", support: "a support team member", auditor: "an auditor (view-only)" };

export function staffInvite(o: { firstName: string; inviter: string; role: string; link: string; hours: number }): EmailMessage {
  const role = ROLE_WORDS[o.role] ?? "a team member";
  return {
    template: "staff_invite",
    subject: "You've been invited to The Billionaire Circle team",
    text: `Hi ${o.firstName},\n\n${o.inviter} has invited you to join The Billionaire Circle team as ${role}.\n\nSet your password here (the link works once and expires in ${o.hours} hours):\n${o.link}\n\nAfter signing in you'll set up two-step sign-in with an authenticator app on your phone.${textFooter}`,
    html: layout({
      preheader: `Set your password to join the team. Expires in ${o.hours} hours.`,
      heading: "You're invited to the team",
      paragraphs: [`Hi ${esc(o.firstName)}, <strong>${esc(o.inviter)}</strong> has invited you to join The Billionaire Circle team as ${role}.`, "Set your password to activate your account. You'll then set up two-step sign-in with an authenticator app on your phone."],
      button: { label: "Set my password", url: o.link },
      note: `This link works once and expires in ${o.hours} hours. If you weren't expecting this, you can ignore it.`,
    }),
  };
}

export function emailChangeConfirm(o: { firstName: string; newEmail: string; link: string }): EmailMessage {
  return {
    template: "email_change_confirm",
    subject: "Confirm your new email address",
    text: `Hi ${o.firstName},\n\nPlease confirm ${o.newEmail} as the new email for your Billionaire Circle account:\n${o.link}\n\nThis link expires in 48 hours. If you didn't ask for this, ignore this email.${textFooter}`,
    html: layout({
      preheader: "One click to confirm your new email address.",
      heading: "Confirm your new email",
      paragraphs: [`Hi ${esc(o.firstName)}, please confirm <strong>${esc(o.newEmail)}</strong> as the new email address for your account.`],
      button: { label: "Confirm new email", url: o.link },
      note: "This link expires in 48 hours. If you didn't ask for this, you can ignore it — nothing will change.",
    }),
  };
}

export function emailChangeNotice(o: { firstName: string; newEmail: string }): EmailMessage {
  return {
    template: "email_change_notice",
    subject: "Someone asked to change your account email",
    text: `Hi ${o.firstName},\n\nA request was made to change your Billionaire Circle email to ${o.newEmail}. Nothing changes until that address is confirmed.\n\nIf this wasn't you, change your password straight away and contact us through Help & support.${textFooter}`,
    html: layout({
      preheader: "Nothing changes until the new address is confirmed.",
      heading: "Email change requested",
      paragraphs: [`Hi ${esc(o.firstName)}, a request was made to change your account email to <strong>${esc(o.newEmail)}</strong>.`, "Nothing changes until that address is confirmed.", "<strong>If this wasn't you</strong>, change your password straight away and contact us through Help &amp; support."],
    }),
  };
}

export function accountClosed(o: { firstName: string }): EmailMessage {
  return {
    template: "account_closed",
    subject: "Your account has been deleted",
    text: `Hi ${o.firstName},\n\nAs you asked, your Billionaire Circle account has been deleted and your personal details erased. Records the law requires us to keep (such as payment and security logs) are retained without your name.\n\nThank you for being part of the founding community. You're welcome back any time.${textFooter}`,
    html: layout({
      preheader: "Your personal details have been erased.",
      heading: "Your account has been deleted",
      paragraphs: [`Hi ${esc(o.firstName)}, as you asked, your account has been deleted and your personal details erased.`, "Records the law requires us to keep, such as payment and security logs, are retained without your name.", "Thank you for being part of the founding community. You're welcome back any time."],
    }),
  };
}
