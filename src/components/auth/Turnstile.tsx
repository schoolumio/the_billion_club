"use client";
import { useEffect, useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
}
declare global {
  interface Window { turnstile?: TurnstileApi }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SCRIPT_SRC;
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => { scriptPromise = null; reject(new Error("turnstile script failed")); };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

/**
 * Cloudflare Turnstile widget. Renders nothing unless NEXT_PUBLIC_TURNSTILE_SITE_KEY is set.
 * Puts the token in a hidden `cf-turnstile-response` field of the surrounding form.
 * Tokens are single-use, so the widget resets whenever `resetKey` changes (e.g. after a failed submit).
 */
export function Turnstile({ action, resetKey }: { action: string; resetKey?: unknown }) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const first = useRef(true);
  const [token, setToken] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !box.current || !window.turnstile || widget.current) return;
        widget.current = window.turnstile.render(box.current, {
          sitekey: siteKey,
          action,
          theme: "light",
          size: "flexible",
          callback: (t: string) => { setToken(t); setFailed(false); },
          "expired-callback": () => setToken(""),
          "error-callback": () => { setToken(""); setFailed(true); },
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [siteKey, action]);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (widget.current && window.turnstile) { window.turnstile.reset(widget.current); setToken(""); }
  }, [resetKey]);

  if (!siteKey) return null;
  return (
    <div>
      <div ref={box} className="min-h-[65px]" data-testid="turnstile" />
      <input type="hidden" name="cf-turnstile-response" value={token} />
      {failed && <p className="mt-1.5 text-xs text-critical">The security check couldn&apos;t load. Check your connection and refresh the page.</p>}
      {!token && !failed && <p className="mt-1.5 flex items-center gap-1.5 text-xs text-navy-500"><ShieldCheck className="h-3.5 w-3.5" aria-hidden />A quick security check keeps fake sign-ups out.</p>}
    </div>
  );
}
