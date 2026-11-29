"use server";

import { z } from "zod";
import { query, one } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/session";
import { NEWS_CATEGORIES, OPP_KINDS } from "@/lib/content/publishing-options";

export interface PublishState { ok?: boolean; saved?: "published" | "draft"; error?: string; fieldErrors?: Record<string, string[] | undefined> }


/**
 * All member and admin pages render live from the database on every request, so
 * there is no cache to clear here; the editor navigates to a fresh URL itself.
 * (Revalidating the current page from these actions could leave the form stuck
 * in a pending state after an earlier validation error.)
 */
const refresh = () => {};
const intentOf = (form: FormData) => (form.get("intent") === "publish" ? "published" : "draft");

/* ---------------------------------- news ---------------------------------- */

const newsSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  title: z.string().trim().min(5, "Give it a title of at least 5 characters").max(140, "Keep the title under 140 characters"),
  body: z.string().trim().min(20, "Write at least a sentence or two").max(4000, "Keep it under 4,000 characters"),
  category: z.enum(NEWS_CATEGORIES, { message: "Choose a category" }),
  pinned: z.string().optional(),
});

export async function saveNewsAction(_: PublishState, form: FormData): Promise<PublishState> {
  const s = await requirePermission("admin:content");
  const p = newsSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { fieldErrors: z.flattenError(p.error).fieldErrors };
  const status = intentOf(form);
  const pinned = p.data.pinned === "on";
  let id = p.data.id || null;
  if (id) {
    const r = await one<{ id: string }>(
      `UPDATE announcements SET title=$2, body=$3, category=$4, pinned=$5, status=$6::content_status, updated_at=now(),
         published_at = CASE WHEN $6::content_status = 'published' AND status <> 'published' THEN now() ELSE published_at END, is_demo = false
       WHERE id=$1 RETURNING id`, [id, p.data.title, p.data.body, p.data.category, pinned, status]);
    if (!r) return { error: "That post no longer exists." };
  } else {
    id = (await one<{ id: string }>(
      `INSERT INTO announcements(title, body, category, pinned, status, created_by, is_demo, published_at) VALUES ($1,$2,$3,$4,$5::content_status,$6,false, now()) RETURNING id`,
      [p.data.title, p.data.body, p.data.category, pinned, status, s.sub]))!.id;
  }
  await audit({ actorId: s.sub, actorEmail: s.email, action: status === "published" ? "NEWS_PUBLISHED" : "NEWS_DRAFT_SAVED", entity: "announcement", entityId: id, metadata: { title: p.data.title, pinned } });
  refresh();
  return { ok: true, saved: status };
}

async function setNewsStatus(form: FormData, status: "published" | "draft" | "archived") {
  const s = await requirePermission("admin:content");
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return;
  await query(`UPDATE announcements SET status=$2::content_status, updated_at=now(), published_at = CASE WHEN $2::content_status = 'published' AND status <> 'published' THEN now() ELSE published_at END WHERE id=$1`, [id.data, status]);
  await audit({ actorId: s.sub, actorEmail: s.email, action: `NEWS_${status.toUpperCase()}`, entity: "announcement", entityId: id.data });
  refresh();
}
export async function publishNewsAction(form: FormData) { await setNewsStatus(form, "published"); }
export async function unpublishNewsAction(form: FormData) { await setNewsStatus(form, "draft"); }
export async function archiveNewsAction(form: FormData) { await setNewsStatus(form, "archived"); }

export async function togglePinAction(form: FormData) {
  const s = await requirePermission("admin:content");
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return;
  await query(`UPDATE announcements SET pinned = NOT pinned, updated_at = now() WHERE id = $1`, [id.data]);
  await audit({ actorId: s.sub, actorEmail: s.email, action: "NEWS_PIN_TOGGLED", entity: "announcement", entityId: id.data });
  refresh();
}

/* ------------------------------ opportunities ----------------------------- */

const today = () => new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10); // Lagos date

const oppSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  kind: z.enum(OPP_KINDS, { message: "Choose a type" }),
  title: z.string().trim().min(5, "Give it a title of at least 5 characters").max(140),
  organisation: z.string().trim().min(2, "Who is offering it?").max(120),
  location: z.string().trim().min(2, "Where is it? (or “Remote” / “Nationwide”)").max(80),
  summary: z.string().trim().min(20, "Describe it in a sentence or two").max(2000),
  how_to_apply: z.string().trim().max(1000).optional().default(""),
  apply_url: z.string().trim().max(500).optional().default("")
    .refine((v) => !v || /^https:\/\/[^\s]+$/.test(v), "Use a full secure link starting with https://"),
  closes_at: z.string().optional().default("")
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Choose a valid date"),
});

export async function saveOpportunityAction(_: PublishState, form: FormData): Promise<PublishState> {
  const s = await requirePermission("admin:content");
  const p = oppSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { fieldErrors: z.flattenError(p.error).fieldErrors };
  const status = intentOf(form);
  const d = p.data;
  if (status === "published" && d.closes_at && d.closes_at < today()) return { fieldErrors: { closes_at: ["The closing date has already passed"] } };
  if (status === "published" && !d.how_to_apply && !d.apply_url) return { fieldErrors: { how_to_apply: ["Tell members how to apply (or add an application link)"] } };
  const vals = [d.kind, d.title, d.organisation, d.location, d.summary, d.how_to_apply || null, d.apply_url || null, d.closes_at || null, status];
  let id = d.id || null;
  if (id) {
    const r = await one<{ id: string }>(
      `UPDATE opportunities SET kind=$2, title=$3, organisation=$4, location=$5, summary=$6, how_to_apply=$7, apply_url=$8, closes_at=$9::date, status=$10::content_status, updated_at=now(), is_demo=false WHERE id=$1 RETURNING id`,
      [id, ...vals]);
    if (!r) return { error: "That opportunity no longer exists." };
  } else {
    id = (await one<{ id: string }>(
      `INSERT INTO opportunities(kind, title, organisation, location, summary, how_to_apply, apply_url, closes_at, status, created_by, is_demo) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::date,$9::content_status,$10,false) RETURNING id`,
      [...vals, s.sub]))!.id;
  }
  await audit({ actorId: s.sub, actorEmail: s.email, action: status === "published" ? "OPPORTUNITY_PUBLISHED" : "OPPORTUNITY_DRAFT_SAVED", entity: "opportunity", entityId: id, metadata: { title: d.title, kind: d.kind } });
  refresh();
  return { ok: true, saved: status };
}

async function setOppStatus(form: FormData, status: "published" | "draft" | "archived") {
  const s = await requirePermission("admin:content");
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return;
  await query(`UPDATE opportunities SET status=$2::content_status, updated_at=now() WHERE id=$1`, [id.data, status]);
  await audit({ actorId: s.sub, actorEmail: s.email, action: `OPPORTUNITY_${status.toUpperCase()}`, entity: "opportunity", entityId: id.data });
  refresh();
}
export async function publishOppAction(form: FormData) { await setOppStatus(form, "published"); }
export async function unpublishOppAction(form: FormData) { await setOppStatus(form, "draft"); }
export async function archiveOppAction(form: FormData) { await setOppStatus(form, "archived"); }
