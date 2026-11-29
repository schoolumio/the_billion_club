"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Loader2, Send } from "lucide-react";
import { saveNewsAction, saveOpportunityAction, type PublishState } from "@/lib/publishing";
import { NEWS_CATEGORIES, OPP_KINDS, OPP_KIND_LABEL } from "@/lib/content/publishing-options";

const f = "mt-1.5 block w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-950 focus:border-navy-900 focus:outline-none focus:ring-4 focus:ring-navy-100";
const Err = ({ e }: { e?: string[] }) => (e?.length ? <p className="mt-1 text-xs font-medium text-critical">{e[0]}</p> : null);

function Buttons({ pending, editing, cancelHref }: { pending: boolean; editing: boolean; cancelHref: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 pt-2">
      <button name="intent" value="publish" disabled={pending} className="inline-flex items-center gap-2 rounded-full bg-gold-500 px-5 py-2.5 text-sm font-semibold text-navy-950 hover:bg-gold-400 disabled:opacity-60">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}{editing ? "Save & publish" : "Publish now"}
      </button>
      <button name="intent" value="draft" disabled={pending} className="rounded-full border border-navy-200 px-5 py-2.5 text-sm font-semibold text-navy-800 hover:bg-mist disabled:opacity-60">Save as draft</button>
      {editing && <Link href={cancelHref} className="px-2 text-sm font-medium text-navy-500 hover:text-navy-900">Cancel</Link>}
    </div>
  );
}

/**
 * Deterministic save: call the server action directly, show errors in place
 * (keeping what was typed), and on success load a fresh copy of the page.
 */
function useSave(save: (s: PublishState, fd: FormData) => Promise<PublishState>, tab: "news" | "jobs") {
  const [state, setState] = useState<PublishState>({});
  const [pending, setPending] = useState(false);
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null);
    setPending(true);
    try {
      const r = await save({}, fd);
      if (r.ok && r.saved) { window.location.assign(`/admin/content?tab=${tab}&saved=${r.saved}`); return; }
      setState(r);
    } catch {
      setState({ error: "Something went wrong saving this. Please try again." });
    }
    setPending(false);
  };
  return { state, pending, onSubmit };
}

/** Small action button for list rows (publish, pin, archive…). Reloads the page when done. */
export function RowAction({ action, id, children, className }: { action: (fd: FormData) => Promise<void>; id: string; children: React.ReactNode; className?: string }) {
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      className={className}
      onClick={async () => {
        setPending(true);
        const fd = new FormData();
        fd.set("id", id);
        try { await action(fd); } finally {
          const q = new URLSearchParams(window.location.search);
          q.delete("saved");
          window.location.assign(`${window.location.pathname}?${q}`);
        }
      }}
    >
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}{children}
    </button>
  );
}

export interface NewsDraft { id?: string; title?: string; body?: string; category?: string; pinned?: boolean }

export function NewsForm({ item }: { item?: NewsDraft }) {
  const { state, pending, onSubmit } = useSave(saveNewsAction, "news");
  const fe = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {item?.id && <input type="hidden" name="id" value={item.id} />}
      {state.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-critical">{state.error}</p>}
      <label className="block text-sm font-medium text-navy-800">Headline
        <input name="title" defaultValue={item?.title} maxLength={140} placeholder="e.g. Lagos community meet-up this Saturday" className={f} />
        <Err e={fe.title} />
      </label>
      <label className="block text-sm font-medium text-navy-800">Message
        <textarea name="body" defaultValue={item?.body} rows={6} maxLength={4000} placeholder="Write it the way you'd explain it to a friend. Short sentences work best." className={f} />
        <Err e={fe.body} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-navy-800">Category
          <select name="category" defaultValue={item?.category ?? "Official"} className={f}>{NEWS_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          <Err e={fe.category} />
        </label>
        <label className="flex items-end gap-3 pb-2.5 text-sm text-navy-800"><input type="checkbox" name="pinned" defaultChecked={item?.pinned} className="h-4 w-4 accent-[#0d1b2b]" /><span><strong>Pin to the top</strong><span className="block text-xs text-navy-500">For important notices, like scam warnings.</span></span></label>
      </div>
      <Buttons pending={pending} editing={!!item?.id} cancelHref="/admin/content?tab=news" />
    </form>
  );
}

export interface OppDraft { id?: string; kind?: string; title?: string; organisation?: string; location?: string; summary?: string; how_to_apply?: string | null; apply_url?: string | null; closes_at?: string | null }

export function OpportunityForm({ item }: { item?: OppDraft }) {
  const { state, pending, onSubmit } = useSave(saveOpportunityAction, "jobs");
  const fe = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {item?.id && <input type="hidden" name="id" value={item.id} />}
      {state.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-critical">{state.error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-navy-800">Type
          <select name="kind" defaultValue={item?.kind ?? "employment"} className={f}>{OPP_KINDS.map((k) => <option key={k} value={k}>{OPP_KIND_LABEL[k]}</option>)}</select>
          <Err e={fe.kind} />
        </label>
        <label className="block text-sm font-medium text-navy-800">Closing date <span className="font-normal text-navy-500">(optional)</span>
          <input type="date" name="closes_at" defaultValue={item?.closes_at ?? ""} className={f} />
          <Err e={fe.closes_at} />
        </label>
      </div>
      <label className="block text-sm font-medium text-navy-800">Title
        <input name="title" defaultValue={item?.title} maxLength={140} placeholder="e.g. Warehouse supervisor" className={f} />
        <Err e={fe.title} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-navy-800">Offered by
          <input name="organisation" defaultValue={item?.organisation} maxLength={120} placeholder="Business or organisation" className={f} />
          <Err e={fe.organisation} />
        </label>
        <label className="block text-sm font-medium text-navy-800">Location
          <input name="location" defaultValue={item?.location} maxLength={80} placeholder="e.g. Ikeja, Lagos · Remote" className={f} />
          <Err e={fe.location} />
        </label>
      </div>
      <label className="block text-sm font-medium text-navy-800">What it is
        <textarea name="summary" defaultValue={item?.summary} rows={4} maxLength={2000} placeholder="What the role or contract involves, and who it suits." className={f} />
        <Err e={fe.summary} />
      </label>
      <label className="block text-sm font-medium text-navy-800">How to apply
        <textarea name="how_to_apply" defaultValue={item?.how_to_apply ?? ""} rows={2} maxLength={1000} placeholder="e.g. Send your CV to careers@example.ng with “TBC member” in the subject." className={f} />
        <Err e={fe.how_to_apply} />
      </label>
      <label className="block text-sm font-medium text-navy-800">Application link <span className="font-normal text-navy-500">(optional, must start with https://)</span>
        <input name="apply_url" defaultValue={item?.apply_url ?? ""} inputMode="url" placeholder="https://" className={f} />
        <Err e={fe.apply_url} />
      </label>
      <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">Never ask members to pay to apply. Only post genuine opportunities you have checked.</p>
      <Buttons pending={pending} editing={!!item?.id} cancelHref="/admin/content?tab=jobs" />
    </form>
  );
}
