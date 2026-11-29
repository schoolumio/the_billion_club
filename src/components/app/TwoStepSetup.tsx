"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Check, Copy, Download, KeyRound, Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { beginTwoStepAction, confirmTwoStepAction, disableTwoStepAction, newRecoveryCodesAction, qrForAction, type CodeState, type SetupState } from "@/lib/auth/security-actions";
import { keepValues } from "@/lib/forms";

const btn = "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition disabled:opacity-60";
const codeInput = "block w-full max-w-[14rem] rounded-xl border border-navy-200 px-3 py-2.5 text-center font-mono text-xl tracking-[0.3em] focus:border-navy-900 focus:outline-none focus:ring-4 focus:ring-navy-100";

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone?: () => void }) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const text = `The Billionaire Circle — backup codes\nEach code works once. Keep them somewhere safe.\n\n${codes.join("\n")}\n`;
  return (
    <div>
      <div className="rounded-2xl border border-gold-200 bg-gold-50/60 p-5">
        <p className="flex items-center gap-2 font-semibold text-navy-950"><KeyRound className="h-4 w-4 text-gold-700" aria-hidden />Save your backup codes now</p>
        <p className="mt-1 text-sm text-navy-700">If you lose your phone, each code lets you sign in once. <strong>You won&apos;t see them again.</strong></p>
        <ul className="mt-4 grid grid-cols-2 gap-2 font-mono text-base tracking-wider text-navy-950 sm:grid-cols-4">
          {codes.map((c) => <li key={c} className="rounded-lg bg-white px-3 py-2 text-center ring-1 ring-gold-200">{c}</li>)}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={`${btn} border border-navy-200 bg-white text-navy-800`} onClick={async () => { try { await navigator.clipboard.writeText(text); } catch {} setCopied(true); }}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? "Copied" : "Copy codes"}</button>
          <a className={`${btn} border border-navy-200 bg-white text-navy-800`} href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`} download="tbc-backup-codes.txt"><Download className="h-4 w-4" />Download</a>
        </div>
      </div>
      {onDone && (
        <div className="mt-5">
          <label className="flex items-center gap-3 text-sm text-navy-800"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="h-4 w-4 accent-[#0d1b2b]" />I&apos;ve saved my backup codes somewhere safe</label>
          <button type="button" disabled={!saved} onClick={onDone} className={`${btn} mt-4 bg-navy-950 text-white`}>Finish</button>
        </div>
      )}
    </div>
  );
}

export function TwoStepSetup({ enabled, required, recoveryLeft, email, nextHref }: { enabled: boolean; required: boolean; recoveryLeft: number; email: string; nextHref: string }) {
  const [start, setStart] = useState<SetupState>({});
  const [starting, startT] = useTransition();
  const [state, confirm, confirming] = useActionState<SetupState, FormData>(confirmTwoStepAction, {});
  const cur = state.step ? state : start;
  const [qr, setQr] = useState("");
  useEffect(() => { if (cur.step === "scan" && cur.url) qrForAction(cur.url).then(setQr); }, [cur.step, cur.url]);

  if (!enabled && cur.step === "codes" && cur.codes) {
    return (
      <div>
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900"><ShieldCheck className="h-4 w-4" aria-hidden />Two-step sign-in is now on.</p>
        <RecoveryCodes codes={cur.codes} onDone={() => window.location.assign(nextHref)} />
      </div>
    );
  }

  if (enabled) return <EnabledPanel required={required} recoveryLeft={recoveryLeft} />;

  if (cur.step === "scan") {
    return (
      <form action={confirm} onSubmit={keepValues(confirm)} className="grid gap-6 md:grid-cols-[auto_1fr]">
        <input type="hidden" name="secret" value={cur.secret} />
        <input type="hidden" name="url" value={cur.url} />
        <div className="flex flex-col items-center">
          <div className="h-48 w-48 rounded-2xl bg-white p-2 ring-1 ring-navy-100 [&_svg]:h-full [&_svg]:w-full" role="img" aria-label="QR code to scan with your authenticator app" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="mt-2 text-xs text-navy-500">Scan with your phone</p>
        </div>
        <div>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-navy-700">
            <li>Install an authenticator app, like <strong>Google Authenticator</strong> or <strong>Microsoft Authenticator</strong>.</li>
            <li>In the app, tap <strong>+</strong> and scan the QR code.<br /><span className="text-xs text-navy-500">Can&apos;t scan? Choose “enter a setup key” and type: </span><code className="mt-1 inline-block break-all rounded bg-mist px-2 py-1 font-mono text-xs tracking-wider text-navy-900">{cur.secret?.match(/.{1,4}/g)?.join(" ")}</code></li>
            <li>Type the 6-digit code the app shows for <strong>The Billionaire Circle ({email})</strong>.</li>
          </ol>
          <label className="mt-5 block text-sm font-medium text-navy-800">6-digit code
            <input name="code" autoFocus autoComplete="one-time-code" inputMode="numeric" maxLength={7} placeholder="123 456" className={`${codeInput} mt-1.5`} />
          </label>
          {cur.error && <p role="alert" className="mt-2 text-sm text-critical">{cur.error}</p>}
          <button disabled={confirming} className={`${btn} mt-4 bg-navy-950 text-white`}>{confirming && <Loader2 className="h-4 w-4 animate-spin" />}Turn on two-step sign-in</button>
        </div>
      </form>
    );
  }

  return (
    <div>
      <div className="flex gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-50 text-gold-700"><Smartphone className="h-6 w-6" aria-hidden /></span>
        <div>
          <p className="font-medium text-navy-950">Protect your account with your phone</p>
          <p className="mt-1 text-sm text-navy-600">After your password, you&apos;ll enter a 6-digit code from a free authenticator app. Even if someone learns your password, they can&apos;t get in without your phone.</p>
        </div>
      </div>
      {start.error && <p role="alert" className="mt-3 text-sm text-critical">{start.error}</p>}
      <button type="button" disabled={starting} onClick={() => startT(async () => setStart(await beginTwoStepAction()))} className={`${btn} mt-5 bg-gold-500 text-navy-950 hover:bg-gold-400`}>{starting && <Loader2 className="h-4 w-4 animate-spin" />}Set up two-step sign-in</button>
    </div>
  );
}

function EnabledPanel({ required, recoveryLeft }: { required: boolean; recoveryLeft: number }) {
  const [codes, newCodes, gen] = useActionState<CodeState, FormData>(newRecoveryCodesAction, {});
  const [off, turnOff, offPending] = useActionState<CodeState, FormData>(disableTwoStepAction, {});
  useEffect(() => { if (off.ok) window.location.reload(); }, [off.ok]);
  return (
    <div className="space-y-6">
      <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900"><ShieldCheck className="h-4 w-4" aria-hidden />Two-step sign-in is on.</p>
      <p className={`text-sm ${recoveryLeft <= 2 ? "font-semibold text-warning" : "text-navy-600"}`}>{recoveryLeft} unused backup code{recoveryLeft === 1 ? "" : "s"} left.{recoveryLeft <= 2 && " Make new ones soon."}</p>
      {codes.codes ? <RecoveryCodes codes={codes.codes} /> : (
        <form action={newCodes} onSubmit={keepValues(newCodes)} className="rounded-2xl border border-navy-100 p-4">
          <p className="text-sm font-medium text-navy-950">Get new backup codes</p>
          <p className="text-xs text-navy-500">Your old codes stop working. Enter a code from your app to confirm.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2"><input name="code" inputMode="numeric" maxLength={7} placeholder="123 456" autoComplete="one-time-code" className={codeInput} /><button disabled={gen} className={`${btn} bg-navy-950 text-white`}>Create new codes</button></div>
          {codes.error && <p role="alert" className="mt-2 text-sm text-critical">{codes.error}</p>}
        </form>
      )}
      {required ? (
        <p className="text-xs text-navy-500">Two-step sign-in is required for staff accounts. If you lose your phone and backup codes, ask another admin to reset it.</p>
      ) : (
        <form action={turnOff} onSubmit={keepValues(turnOff)} className="rounded-2xl border border-red-100 p-4">
          <p className="text-sm font-medium text-navy-950">Turn off two-step sign-in</p>
          <p className="text-xs text-navy-500">Not recommended. Enter a code from your app (or a backup code) to confirm.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2"><input name="code" maxLength={12} placeholder="123 456" autoComplete="one-time-code" className={codeInput} /><button disabled={offPending} className={`${btn} border border-red-200 text-critical`}>Turn off</button></div>
          {off.error && <p role="alert" className="mt-2 text-sm text-critical">{off.error}</p>}
        </form>
      )}
    </div>
  );
}
