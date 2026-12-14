import { useEffect } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  InstagramIcon,
  Video01Icon,
  Globe02Icon,
  UserGroupIcon,
  Refresh01Icon,
  Download04Icon,
  Delete02Icon,
  PlusSignIcon,
  MoreHorizontalIcon,
  UserGroup03Icon,
  EyeIcon,
  FavouriteIcon,
  Comment01Icon,
  ChartLineData01Icon,
  CheckmarkCircle02Icon,
  LinkSquare02Icon,
} from "@hugeicons/core-free-icons";
import { cn, compact, formatDateTime } from "@/lib/utils";
import { useChannelAnalytics, useHealth, useImportRecent } from "@/lib/api";
import { Page, EmptyState } from "@/components/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PostCard } from "@/components/post-card";
import { channelColor, useChannelContext } from "@/components/channel-provider";
import { useChannelActions } from "@/components/channel-actions";
import { matchesQuery, useSearch } from "@/components/search-provider";

function Metric({ icon, label, value }: { icon: IconSvgElement; label: string; value?: number }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
      <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <HugeiconsIcon icon={icon} size={17} />
      </span>
      <div>
        <div className="text-lg font-bold tabular-nums">{compact(value)}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}

export function ChannelPage() {
  const { channelId } = useParams({ from: "/channels/$channelId" });
  const { channels, allPosts, setSelected } = useChannelContext();
  const { connect, removeChannel } = useChannelActions();
  const caps = useHealth().data?.capabilities ?? {};
  const analytics = useChannelAnalytics();
  const importer = useImportRecent();
  const { query } = useSearch();
  const channel = channels.find((c) => c.id === channelId);
  useEffect(() => setSelected(channelId), [channelId, setSelected]);
  const posts = allPosts.filter((p) => p.channel === channelId && matchesQuery(p, query));
  const published = posts.filter((p) => p.status === "published");
  const views = published.reduce((s, p) => s + (p.stats?.views ?? 0), 0);

  if (!channel) return <Page><EmptyState icon={InstagramIcon} title="Channel not found" description={`"${channelId}" isn't in content/channels.json.`} /></Page>;
  const s = channel.stats;

  return (
    <Page>
      <Card className="overflow-hidden p-0">
        <div className="h-24 sm:h-32" style={{ background: `linear-gradient(120deg, ${channelColor(channel.id)}, transparent 85%)` }} />
        <CardContent className="-mt-10 flex flex-col gap-4 p-5 lg:flex-row lg:items-end">
          <Avatar className="size-20 rounded-2xl border-4 border-card">
            <AvatarFallback className="rounded-2xl text-2xl" style={{ background: channelColor(channel.id), color: "#111" }}>
              {channel.handle.replace("@", "").slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">{channel.handle}</h1>
              {channel.connectedAt ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-success/12 px-1.5 py-0.5 text-[11px] font-medium text-success">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={12} /> Connected
                </span>
              ) : (
                <span className="rounded-md bg-warning/15 px-1.5 py-0.5 text-[11px] font-medium">Not connected</span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {channel.client && <span className="flex items-center gap-1"><HugeiconsIcon icon={UserGroupIcon} size={14} />{channel.client}</span>}
              <span className="flex items-center gap-1"><HugeiconsIcon icon={Globe02Icon} size={14} />{channel.timezone}</span>
              <span className="flex items-center gap-1 font-mono text-xs"><HugeiconsIcon icon={InstagramIcon} size={14} />profile: {channel.providerUser}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild>
              <Link to="/new" search={{ channel: channel.id }}>
                <HugeiconsIcon icon={PlusSignIcon} size={16} /> New reel
              </Link>
            </Button>
            {!channel.connectedAt && caps.connect !== false && (
              <Button variant="outline" onClick={() => connect(channel)}>
                <HugeiconsIcon icon={InstagramIcon} size={16} /> Connect Instagram
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Channel actions">
                  <HugeiconsIcon icon={MoreHorizontalIcon} size={18} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuItem onSelect={() => analytics.mutate(channel.id)} disabled={analytics.isPending}>
                  <HugeiconsIcon icon={Refresh01Icon} size={16} /> Refresh analytics
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => importer.mutate({ id: channel.id, days: 30 })} disabled={importer.isPending}>
                  <HugeiconsIcon icon={Download04Icon} size={16} /> Import last 30 days
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => connect(channel)}>
                  <HugeiconsIcon icon={InstagramIcon} size={16} /> {channel.connectedAt ? "Reconnect Instagram" : "Connect Instagram"}
                </DropdownMenuItem>
                {channel.url && (
                  <DropdownMenuItem asChild>
                    <a href={channel.url} target="_blank" rel="noreferrer">
                      <HugeiconsIcon icon={LinkSquare02Icon} size={16} /> Open profile
                    </a>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => removeChannel(channel)} className="text-destructive focus:text-destructive">
                  <HugeiconsIcon icon={Delete02Icon} size={16} /> Remove channel…
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HugeiconsIcon icon={ChartLineData01Icon} size={18} /> Account analytics
          </CardTitle>
          <CardDescription>{s?.updatedAt ? `From Instagram via ${"Upload-Post"} · synced ${formatDateTime(s.updatedAt)}` : "Not synced yet. Connect the account, then refresh."}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Metric icon={UserGroup03Icon} label="Followers" value={s?.followers} />
            <Metric icon={EyeIcon} label="Views" value={s?.views ?? views} />
            <Metric icon={ChartLineData01Icon} label="Reach" value={s?.reach} />
            <Metric icon={FavouriteIcon} label="Likes" value={s?.likes} />
            <Metric icon={Comment01Icon} label="Comments" value={s?.comments} />
            <Metric icon={Video01Icon} label="Reels here" value={posts.length} />
          </div>
          <Button variant="outline" size="sm" className="w-fit" disabled={analytics.isPending} onClick={() => analytics.mutate(channel.id)}>
            <HugeiconsIcon icon={Refresh01Icon} size={15} className={cn(analytics.isPending && "animate-spin")} /> Refresh analytics & sync reels
          </Button>
        </CardContent>
      </Card>

      {posts.length === 0 ? (
        <EmptyState
          icon={Video01Icon}
          title="No reels for this channel"
          description="Upload one, import the last 30 days from Instagram, or ask Claude Code to make one."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link to="/new" search={{ channel: channel.id }}>New reel</Link>
              </Button>
              <Button variant="outline" onClick={() => importer.mutate({ id: channel.id, days: 30 })} disabled={importer.isPending}>
                Import last 30 days
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {posts.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </div>
      )}
    </Page>
  );
}
