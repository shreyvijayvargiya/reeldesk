import { Link } from "@tanstack/react-router";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { CheckmarkCircle02Icon, Clock01Icon, SentIcon, EyeIcon, ArrowRight01Icon, Video01Icon, ChartLineData01Icon, AiChat02Icon } from "@hugeicons/core-free-icons";
import { motion } from "framer-motion";
import { compact, formatDateTime } from "@/lib/utils";
import { Page, PageHeader, EmptyState } from "@/components/page";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { PostCard } from "@/components/post-card";
import { channelColor, useChannelContext } from "@/components/channel-provider";
import { usePostSheet } from "@/components/post-sheet";
import { STATUS_META } from "@/components/status-badge";
import { STATUSES } from "@/lib/types";

function Stat({ icon, label, value, hint, tone, i }: { icon: IconSvgElement; label: string; value: string | number; hint: string; tone: string; i: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <CardDescription>{label}</CardDescription>
          <CardAction>
            <span className={`flex size-8 items-center justify-center rounded-lg ${tone}`}>
              <HugeiconsIcon icon={icon} size={16} />
            </span>
          </CardAction>
          <CardTitle className="text-2xl font-bold tabular-nums sm:text-3xl">{value}</CardTitle>
        </CardHeader>
        <CardContent className="px-4 text-xs text-muted-foreground">{hint}</CardContent>
      </Card>
    </motion.div>
  );
}

export function DashboardPage() {
  const { posts, channels, allPosts, isLoading, current } = useChannelContext();
  const { open } = usePostSheet();
  const ready = posts.filter((p) => p.status === "ready" || p.status === "failed");
  const scheduled = posts.filter((p) => p.status === "scheduled").sort((a, b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? ""));
  const published = posts.filter((p) => p.status === "published");
  const views = published.reduce((s, p) => s + (p.stats?.views ?? 0), 0);
  const top = [...published].sort((a, b) => (b.stats?.views ?? 0) - (a.stats?.views ?? 0)).slice(0, 5);
  const maxViews = top[0]?.stats?.views ?? 1;
  const visibleChannels = current ? [current] : channels;

  if (isLoading) {
    return (
      <Page>
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>
        <Skeleton className="h-80" />
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        title={current ? current.handle : "Overview"}
        description={current ? `${current.client ?? "Channel"} · ${current.timezone}` : `Every reel Claude Code made, across ${channels.length} channels.`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/posts">
                Open board <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
              </Link>
            </Button>
            <Button asChild>
              <Link to="/new">
                <HugeiconsIcon icon={AiChat02Icon} size={16} /> New reel
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat i={0} icon={CheckmarkCircle02Icon} label="Ready to post" value={ready.length} hint="Waiting for publish or schedule" tone="bg-brand/20 text-foreground" />
        <Stat i={1} icon={Clock01Icon} label="Scheduled" value={scheduled.length} hint={scheduled[0] ? `Next: ${formatDateTime(scheduled[0].scheduledAt)}` : "Nothing queued"} tone="bg-info/15 text-info" />
        <Stat i={2} icon={SentIcon} label="Published" value={published.length} hint={`${allPosts.length} reels on disk in total`} tone="bg-success/15 text-success" />
        <Stat i={3} icon={EyeIcon} label="Total views" value={compact(views)} hint="From provider stats in post.json" tone="bg-muted text-muted-foreground" />
      </div>

      {posts.length === 0 ? (
        <EmptyState
          icon={Video01Icon}
          title="No reels yet"
          description="Upload a reel from the dashboard, or ask Claude Code to make one. It appears here automatically."
          action={
            <Button asChild>
              <Link to="/new">Create your first reel</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Ready to post</CardTitle>
              <CardDescription>Approved reels with video, cover and caption on disk.</CardDescription>
              <CardAction>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/posts">View all</Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              {ready.length === 0 ? (
                <EmptyState icon={CheckmarkCircle02Icon} title="Inbox zero" description="Everything is scheduled or published." className="py-8" />
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                  {ready.slice(0, 4).map((p) => (
                    <PostCard key={p.id} post={p} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Up next</CardTitle>
              <CardDescription>Posted by the provider at these times.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              {scheduled.length === 0 && <p className="text-sm text-muted-foreground">No scheduled reels.</p>}
              {scheduled.slice(0, 5).map((p) => (
                <PostCard key={p.id} post={p} variant="compact" />
              ))}
              {scheduled.length > 0 && (
                <Button variant="ghost" size="sm" asChild className="mt-1 w-full">
                  <Link to="/calendar">Open calendar</Link>
                </Button>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HugeiconsIcon icon={ChartLineData01Icon} size={18} /> Top reels by views
              </CardTitle>
              <CardDescription>Published reels with stats synced into post.json.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {top.length === 0 && <p className="text-sm text-muted-foreground">No published reels with stats yet.</p>}
              {top.map((p, i) => (
                <button key={p.id} onClick={() => open(p.id)} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 text-left">
                  <span className="truncate text-sm">{p.caption.split("\n")[0]}</span>
                  <span className="text-sm font-semibold tabular-nums">{compact(p.stats?.views)}</span>
                  <span className="col-span-2 h-2 overflow-hidden rounded-full bg-muted">
                    <motion.span
                      className="block h-full rounded-full"
                      style={{ background: channelColor(p.channel) }}
                      initial={{ width: 0 }}
                      animate={{ width: `${((p.stats?.views ?? 0) / maxViews) * 100}%` }}
                      transition={{ delay: 0.1 + i * 0.06, duration: 0.6, ease: "easeOut" }}
                    />
                  </span>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Channels</CardTitle>
              <CardDescription>Pipeline per account.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              {visibleChannels.map((c) => {
                const cp = allPosts.filter((p) => p.channel === c.id);
                return (
                  <Link key={c.id} to="/channels/$channelId" params={{ channelId: c.id }} className="grid gap-2 rounded-lg p-1 transition-colors hover:bg-accent/50">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="size-2.5 rounded-full" style={{ background: channelColor(c.id) }} />
                      <span className="font-medium">{c.handle}</span>
                      <span className="ml-auto text-xs text-muted-foreground">{cp.length} reels</span>
                    </div>
                    <div className="flex h-2 overflow-hidden rounded-full bg-muted">
                      {STATUSES.map((s) => {
                        const n = cp.filter((p) => p.status === s).length;
                        return n ? <span key={s} className={STATUS_META[s].dot} style={{ width: `${(n / cp.length) * 100}%` }} title={`${n} ${s}`} /> : null;
                      })}
                    </div>
                  </Link>
                );
              })}
              <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[11px] text-muted-foreground">
                {STATUSES.map((s) => (
                  <span key={s} className="flex items-center gap-1">
                    <span className={`size-2 rounded-full ${STATUS_META[s].dot}`} />
                    {STATUS_META[s].label}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </Page>
  );
}
