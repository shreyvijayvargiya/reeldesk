import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, ArrowRight01Icon, Calendar03Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import type { Post } from "@/lib/types";
import { Page, PageHeader, EmptyState } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { channelColor, useChannelContext } from "@/components/channel-provider";
import { usePostSheet } from "@/components/post-sheet";
import { STATUS_META, StatusBadge } from "@/components/status-badge";

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const postDate = (p: Post) => (p.status === "scheduled" ? p.scheduledAt : p.status === "published" ? (p.publishedAt ?? p.createdAt) : undefined);
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function CalendarPage() {
  const { posts } = useChannelContext();
  const { open } = usePostSheet();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const byDay = useMemo(() => {
    const m = new Map<string, Post[]>();
    for (const p of posts) {
      const iso = postDate(p);
      if (!iso) continue;
      const k = dayKey(new Date(iso));
      m.set(k, [...(m.get(k) ?? []), p]);
    }
    return m;
  }, [posts]);

  const start = new Date(cursor);
  start.setDate(1 - ((cursor.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const today = dayKey(new Date());
  const monthLabel = cursor.toLocaleDateString("en", { month: "long", year: "numeric" });
  const agenda = days.filter((d) => d.getMonth() === cursor.getMonth() && byDay.has(dayKey(d)));

  const nav = (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon-sm" aria-label="Previous month" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>
        <HugeiconsIcon icon={ArrowLeft01Icon} size={16} />
      </Button>
      <Button variant="outline" size="sm" onClick={() => setCursor(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>
        Today
      </Button>
      <Button variant="outline" size="icon-sm" aria-label="Next month" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>
        <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
      </Button>
      <Button size="sm" className="ml-1" asChild>
        <Link to="/new" search={{ date: today }}>
          <HugeiconsIcon icon={PlusSignIcon} size={16} /> Schedule reel
        </Link>
      </Button>
    </div>
  );

  return (
    <Page>
      <PageHeader title={monthLabel} description="Scheduled and published reels by day." actions={nav} />

      <Card className="hidden gap-0 overflow-hidden p-0 md:flex">
        <div className="grid grid-cols-7 border-b bg-muted/40 text-xs font-medium text-muted-foreground">
          {WEEK.map((d) => (
            <div key={d} className="px-3 py-2">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d, i) => {
            const k = dayKey(d);
            const items = byDay.get(k) ?? [];
            const inMonth = d.getMonth() === cursor.getMonth();
            return (
              <div key={k} className={cn("group min-h-28 border-b p-1.5 lg:min-h-32", i % 7 !== 6 && "border-r", !inMonth && "bg-muted/30 text-muted-foreground/60")}>
                <div className="mb-1 flex items-center justify-between">
                  <div className={cn("flex size-6 items-center justify-center rounded-full text-xs tabular-nums", k === today && "bg-brand font-semibold text-brand-foreground")}>{d.getDate()}</div>
                  {k >= today && (
                    <Link
                      to="/new"
                      search={{ date: k }}
                      className="flex size-6 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-accent hover:text-foreground focus-visible:opacity-100"
                      aria-label={`Schedule a reel on ${k}`}
                      title="Schedule a reel on this day"
                    >
                      <HugeiconsIcon icon={PlusSignIcon} size={14} />
                    </Link>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  {items.slice(0, 3).map((p) => (
                    <button
                      key={p.id}
                      onClick={() => open(p.id)}
                      className="flex items-center gap-1.5 truncate rounded-md border bg-card px-1.5 py-1 text-left text-[11px] shadow-xs hover:bg-accent"
                      style={{ borderLeft: `3px solid ${channelColor(p.channel)}` }}
                    >
                      <span className={cn("size-1.5 shrink-0 rounded-full", STATUS_META[p.status].dot)} />
                      <span className="truncate">{p.caption.split("\n")[0]}</span>
                    </button>
                  ))}
                  {items.length > 3 && <span className="px-1 text-[10px] text-muted-foreground">+{items.length - 3} more</span>}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="flex flex-col gap-4 md:hidden">
        {agenda.length === 0 && <EmptyState icon={Calendar03Icon} title="Nothing this month" description="Scheduled reels show up here." />}
        {agenda.map((d) => (
          <div key={dayKey(d)} className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              {d.toLocaleDateString("en", { weekday: "long", day: "numeric", month: "short" })}
              {dayKey(d) >= today && (
                <Link to="/new" search={{ date: dayKey(d) }} className="flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-accent" aria-label="Add reel on this day">
                  <HugeiconsIcon icon={PlusSignIcon} size={13} /> Add
                </Link>
              )}
            </div>
            {byDay.get(dayKey(d))!.map((p) => (
              <Card key={p.id} className="gap-0 py-0" onClick={() => open(p.id)}>
                <CardContent className="flex items-center gap-3 p-3">
                  <span className="h-10 w-1 rounded-full" style={{ background: channelColor(p.channel) }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{p.caption.split("\n")[0]}</div>
                    <div className="text-xs text-muted-foreground">{new Date(postDate(p)!).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })} · {p.channel}</div>
                  </div>
                  <StatusBadge status={p.status} />
                </CardContent>
              </Card>
            ))}
          </div>
        ))}
      </div>
    </Page>
  );
}
