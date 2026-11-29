import Link from "next/link";
import { clsx } from "clsx";
import { Archive, Briefcase, CheckCircle2, Eye, EyeOff, Megaphone, Pencil, Pin, PinOff, Send } from "lucide-react";
import { requirePermission } from "@/lib/auth/session";
import { allAnnouncements, allOpportunities } from "@/lib/db/queries";
import { archiveNewsAction, archiveOppAction, publishNewsAction, publishOppAction, togglePinAction, unpublishNewsAction, unpublishOppAction } from "@/lib/publishing";
import { OPP_KIND_LABEL } from "@/lib/content/publishing-options";
import { DemoTag, EmptyState, PageTitle, Panel, fmtDate } from "@/components/app/ui";
import { NewsForm, OpportunityForm, RowAction } from "@/components/app/ContentForms";

const STATUS: Record<string, { label: string; cls: string }> = {
  published: { label: "Live", cls: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  draft: { label: "Draft", cls: "bg-amber-50 text-amber-800 ring-amber-200" },
  archived: { label: "Archived", cls: "bg-navy-50 text-navy-600 ring-navy-200" },
};
const Status = ({ s, expired }: { s: string; expired?: boolean }) => {
  const x = expired && s === "published" ? { label: "Closed", cls: "bg-navy-50 text-navy-600 ring-navy-200" } : STATUS[s] ?? STATUS.draft;
  return <span className={clsx("rounded-full px-2 py-0.5 text-[0.68rem] font-semibold ring-1 ring-inset", x.cls)}>{x.label}</span>;
};
const iconBtn = "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-navy-700 hover:bg-mist";

export default async function Content({ searchParams }: { searchParams: Promise<{ tab?: string; edit?: string; saved?: string }> }) {
  await requirePermission("admin:content");
  const sp = await searchParams;
  const tab = sp.tab === "jobs" ? "jobs" : "news";
  const [news, opps] = await Promise.all([allAnnouncements(), allOpportunities()]);
  const editingNews = tab === "news" && sp.edit ? news.find((n) => n.id === sp.edit) : undefined;
  const editingOpp = tab === "jobs" && sp.edit ? opps.find((o) => o.id === sp.edit) : undefined;
  const liveNews = news.filter((n) => n.status === "published").length;
  const liveOpps = opps.filter((o) => o.status === "published" && !o.expired).length;

  return (
    <>
      <PageTitle eyebrow="People" title="News & opportunities" lead="Post news and opportunities to every member's dashboard. Members only see what's live." />

      {sp.saved && (
        <p role="status" className="mb-6 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4" aria-hidden />{sp.saved === "published" ? "Published — members can see it now." : "Saved as a draft. Members can't see it yet."}
        </p>
      )}

      <div className="mb-6 flex w-fit rounded-full bg-white p-1 ring-1 ring-navy-100" role="tablist">
        <Link role="tab" aria-selected={tab === "news"} href="?tab=news" className={clsx("inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold", tab === "news" ? "bg-navy-950 text-white" : "text-navy-600 hover:text-navy-950")}><Megaphone className="h-4 w-4" aria-hidden />News <span className="tabular opacity-70">{liveNews}</span></Link>
        <Link role="tab" aria-selected={tab === "jobs"} href="?tab=jobs" className={clsx("inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold", tab === "jobs" ? "bg-navy-950 text-white" : "text-navy-600 hover:text-navy-950")}><Briefcase className="h-4 w-4" aria-hidden />Opportunities <span className="tabular opacity-70">{liveOpps}</span></Link>
      </div>

      {tab === "news" ? (
        <div className="grid gap-6 xl:grid-cols-[1fr_1.15fr]">
          <Panel title={editingNews ? "Edit post" : "Write a new post"} description="Appears on every member's Home page, under “News from TBC”.">
            <NewsForm key={editingNews?.id ?? "new"} item={editingNews ? { id: editingNews.id, title: editingNews.title, body: editingNews.body, category: editingNews.category, pinned: editingNews.pinned } : undefined} />
          </Panel>
          <Panel title={`All posts (${news.length})`} description="Drafts first, then live posts. Members see the 4 most recent live posts; pinned posts stay on top.">
            {news.length === 0 ? <EmptyState icon={<Megaphone className="h-5 w-5" />} title="No posts yet" body="Write your first post on the left." /> : (
              <ul className="divide-y divide-navy-50">
                {news.map((n) => (
                  <li key={n.id} className={clsx("py-4 first:pt-0", n.status === "archived" && "opacity-60")}>
                    <div className="flex flex-wrap items-center gap-2">
                      <Status s={n.status} />{n.pinned && <span className="inline-flex items-center gap-1 text-[0.68rem] font-semibold text-gold-800"><Pin className="h-3 w-3" aria-hidden />Pinned</span>}
                      <span className="text-[0.68rem] font-semibold uppercase tracking-wider text-gold-700">{n.category}</span>{n.is_demo && <DemoTag />}
                    </div>
                    <p className="mt-1.5 font-medium text-navy-950">{n.title}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-navy-600">{n.body}</p>
                    <p className="mt-1 text-xs text-navy-400">{n.status === "published" ? `Live since ${fmtDate(n.published_at)}` : `Updated ${fmtDate(n.updated_at)}`}{n.author ? ` · by ${n.author}` : ""}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <Link href={`?tab=news&edit=${n.id}`} className={iconBtn}><Pencil className="h-3.5 w-3.5" aria-hidden />Edit</Link>
                      <>
                        {n.status !== "published" && <RowAction action={publishNewsAction} id={n.id} className={iconBtn}><Send className="h-3.5 w-3.5" aria-hidden />Publish</RowAction>}
                        {n.status === "published" && <RowAction action={unpublishNewsAction} id={n.id} className={iconBtn}><EyeOff className="h-3.5 w-3.5" aria-hidden />Unpublish</RowAction>}
                        {n.status === "published" && <RowAction action={togglePinAction} id={n.id} className={iconBtn}>{n.pinned ? <><PinOff className="h-3.5 w-3.5" aria-hidden />Unpin</> : <><Pin className="h-3.5 w-3.5" aria-hidden />Pin</>}</RowAction>}
                        {n.status !== "archived" && <RowAction action={archiveNewsAction} id={n.id} className={iconBtn}><Archive className="h-3.5 w-3.5" aria-hidden />Archive</RowAction>}
                      </>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_1.15fr]">
          <Panel title={editingOpp ? "Edit opportunity" : "Post an opportunity"} description="Jobs, supplier contracts, training and business opportunities. Members see them under Opportunities.">
            <OpportunityForm key={editingOpp?.id ?? "new"} item={editingOpp ? { ...editingOpp, closes_at: editingOpp.closes_at ? new Date(editingOpp.closes_at).toISOString().slice(0, 10) : null } : undefined} />
          </Panel>
          <Panel title={`All opportunities (${opps.length})`} description="Closed ones disappear from members' view automatically after the closing date.">
            {opps.length === 0 ? <EmptyState icon={<Briefcase className="h-5 w-5" />} title="No opportunities yet" body="Post your first one on the left." /> : (
              <ul className="divide-y divide-navy-50">
                {opps.map((o) => (
                  <li key={o.id} className={clsx("py-4 first:pt-0", (o.status === "archived" || o.expired) && "opacity-60")}>
                    <div className="flex flex-wrap items-center gap-2">
                      <Status s={o.status} expired={o.expired} /><span className="text-[0.68rem] font-semibold uppercase tracking-wider text-gold-700">{OPP_KIND_LABEL[o.kind as keyof typeof OPP_KIND_LABEL] ?? o.kind}</span>{o.is_demo && <DemoTag />}
                    </div>
                    <p className="mt-1.5 font-medium text-navy-950">{o.title}</p>
                    <p className="text-xs text-navy-500">{o.organisation} · {o.location}{o.closes_at ? ` · closes ${fmtDate(o.closes_at)}` : ""}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-navy-600">{o.summary}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <Link href={`?tab=jobs&edit=${o.id}`} className={iconBtn}><Pencil className="h-3.5 w-3.5" aria-hidden />Edit</Link>
                      <>
                        {o.status !== "published" && <RowAction action={publishOppAction} id={o.id} className={iconBtn}><Eye className="h-3.5 w-3.5" aria-hidden />Publish</RowAction>}
                        {o.status === "published" && <RowAction action={unpublishOppAction} id={o.id} className={iconBtn}><EyeOff className="h-3.5 w-3.5" aria-hidden />Unpublish</RowAction>}
                        {o.status !== "archived" && <RowAction action={archiveOppAction} id={o.id} className={iconBtn}><Archive className="h-3.5 w-3.5" aria-hidden />Archive</RowAction>}
                      </>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
