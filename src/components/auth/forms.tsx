"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { loginAction, verifyTwoStepAction, requestPasswordReset, resetPasswordAction, type FormState, type ResetRequestState, type ResetState } from "@/lib/auth/actions";
import { keepValues } from "@/lib/forms";
import { Turnstile } from "./Turnstile";

export const input = "mt-1.5 block w-full rounded-xl border border-navy-200 bg-white px-4 py-3 text-sm text-navy-950 placeholder:text-navy-300 focus:border-navy-900 focus:outline-none focus:ring-4 focus:ring-navy-100";

export function FieldError({ e }: { e?: string[] }) {
  return e?.length ? <p className="mt-1.5 text-xs font-medium text-critical">{e[0]}</p> : null;
}

export function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button disabled={pending} className="flex w-full items-center justify-center gap-2 rounded-full bg-navy-950 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60">
      {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Password({ name, autoComplete, error }: { name: string; autoComplete: string; error?: string[] }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={name} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} required className={input + " pr-12"} aria-invalid={!!error} />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-[calc(50%+3px)] -translate-y-1/2 text-navy-400 hover:text-navy-800" aria-label={show ? "Hide password" : "Show password"}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, {});
  return (
    <form action={action} onSubmit={keepValues(action)} className="space-y-5" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      {state.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-critical">{state.error}</p>}
      <label className="block text-sm font-medium text-navy-800">Email address
        <input name="email" type="email" autoComplete="email" required className={input} aria-invalid={!!state.fieldErrors?.email} />
        <FieldError e={state.fieldErrors?.email} />
      </label>
      <div className="flex items-baseline justify-between">
        <label className="block text-sm font-medium text-navy-800" htmlFor="password">Password</label>
        <Link href="/forgot-password" className="text-sm font-semibold text-navy-700 underline-offset-2 hover:text-navy-950 hover:underline">Forgot password?</Link>
      </div>
      <div className="!mt-0"><Password name="password" autoComplete="current-password" error={state.fieldErrors?.password} /><FieldError e={state.fieldErrors?.password} /></div>
      <Submit pending={pending}>Sign in securely</Submit>
      <p className="text-center text-sm text-navy-600">New here? <Link href="/join" className="font-semibold text-navy-950 underline-offset-2 hover:underline">Join the waitlist</Link></p>
    </form>
  );
}


/* ------------------------------ password reset ----------------------------- */


export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<ResetRequestState, FormData>(requestPasswordReset, {});
  if (state.sent) {
    return (
      <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
        <p className="flex items-center gap-2 font-semibold"><MailCheck className="h-5 w-5" aria-hidden />Check your email</p>
        <p className="mt-2 leading-relaxed">If an account exists for that address, we&apos;ve sent a link to reset your password. It works once and expires in 1 hour. Don&apos;t forget to check your spam folder.</p>
        {state.demoLink && (
          <a href={state.demoLink} className="mt-4 inline-flex rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white">Open reset link (demo account — email not set up)</a>
        )}
        <p className="mt-4"><Link href="/login" className="font-semibold underline underline-offset-2">Back to sign in</Link></p>
      </div>
    );
  }
  return (
    <form action={action} onSubmit={keepValues(action)} className="space-y-5" noValidate>
      {state.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-critical">{state.error}</p>}
      <label className="block text-sm font-medium text-navy-800">Email address
        <input name="email" type="email" autoComplete="email" inputMode="email" required autoFocus className={input} aria-invalid={!!state.fieldErrors?.email} />
        <FieldError e={state.fieldErrors?.email} />
      </label>
      <Turnstile action="reset" resetKey={state} />
      <Submit pending={pending}>Send me a reset link</Submit>
      <p className="text-center text-sm text-navy-600">Remembered it? <Link href="/login" className="font-semibold text-navy-950 underline-offset-2 hover:underline">Sign in</Link></p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPasswordAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValues(action)} className="space-y-5" noValidate>
      <input type="hidden" name="token" value={token} />
      {state.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-critical">
          {state.error} <Link href="/forgot-password" className="font-semibold underline">Get a new link</Link>
        </p>
      )}
      <div>
        <label className="block text-sm font-medium text-navy-800" htmlFor="password">New password <span className="font-normal text-navy-500">(10+ characters, a capital letter and a number)</span></label>
        <div className="mt-1"><Password name="password" autoComplete="new-password" error={fe.password} /></div>
        <FieldError e={fe.password} />
      </div>
      <div>
        <label className="block text-sm font-medium text-navy-800" htmlFor="confirm">Type it again</label>
        <div className="mt-1"><Password name="confirm" autoComplete="new-password" error={fe.confirm} /></div>
        <FieldError e={fe.confirm} />
      </div>
      <Submit pending={pending}>Save new password</Submit>
      <p className="text-xs leading-relaxed text-navy-500">For your security, you&apos;ll be signed out on all devices and asked to sign in with your new password.</p>
    </form>
  );
}

/* ------------------------------ two-step code ------------------------------ */

export function TwoStepForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(verifyTwoStepAction, {});
  const [backup, setBackup] = useState(false);
  return (
    <form action={action} onSubmit={keepValues(action)} className="space-y-5" noValidate>
      {state.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-critical">{state.error} {state.error.includes("timed out") && <Link href="/login" className="font-semibold underline">Sign in again</Link>}</p>}
      <label className="block text-sm font-medium text-navy-800">{backup ? "Backup code" : "6-digit code from your authenticator app"}
        <input
          name="code"
          autoFocus
          autoComplete="one-time-code"
          inputMode={backup ? "text" : "numeric"}
          maxLength={backup ? 12 : 7}
          placeholder={backup ? "XXXX-XXXX" : "123 456"}
          className={input + " text-center font-mono text-2xl tracking-[0.3em]"}
          aria-invalid={!!state.fieldErrors?.code}
        />
        <FieldError e={state.fieldErrors?.code} />
      </label>
      <Submit pending={pending}>Verify and sign in</Submit>
      <button type="button" onClick={() => setBackup((b) => !b)} className="w-full text-center text-sm font-semibold text-navy-700 underline-offset-2 hover:underline">
        {backup ? "Use my authenticator app instead" : "Lost your phone? Use a backup code"}
      </button>
    </form>
  );
}
