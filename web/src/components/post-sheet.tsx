import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  SentIcon,
  Calendar03Icon,
  Folder01Icon,
  AlertCircleIcon,
  EyeIcon,
  FavouriteIcon,
  Comment01Icon,
  Loading03Icon,
  FileEditIcon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  Refresh01Icon,
  LinkSquare02Icon,
  Cancel01Icon,
  Clock01Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { compact, copyText, formatDateTime, cn } from "@/lib/utils";
import { coverUrl, mediaUrl, useCancelSchedule, useDeletePost, useEditPost, useHealth, usePublish, useSyncPost } from "@/lib/api";
import { fullCaption, type Post } from "@/lib/types";
import { channelColor, useChannelContext } from "./channel-provider";
import { StatusBadge } from "./status-badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "./ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Button } from "./ui/button";
import { Input, Label, Textarea } from "./ui/misc";
import { ConfirmDialog, CheckRow } from "./confirm-dialog";

const Ctx = createContext<{ open: (id: string) => void }>({ open: () => {} });
export const usePostSheet = () => useContext(Ctx);

const pad = (n: number) => String(n).padStart(2, "0");
function toLocalInput(iso?: string) {
  const d = iso ? new Date(iso) : new Date(Date.now() + 864e5);
  if (!iso) d.setHours(19, 0, 0, 0);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function PostDetail({ post, onClose }: { post: Post; onClose: () => void }) {
  const { channels } = useChannelContext();
  const channel = channels.find((c) => c.id === post.channel);
  const caps = useHealth().data?.capabilities ?? {};
  const edit = useEditPost();
  const publish = usePublish();
  const cancel = useCancelSchedule();
  const sync = useSyncPost();
  const del = useDeletePost();

  const [caption, setCaption] = useState(post.caption);
  const [tags, setTags] = useState(post.hashtags.join(", "));
  const [when, setWhen] = useState(() => toLocalInput());
  const [reWhen, setReWhen] = useState(() => toLocalInput(post.scheduledAt));
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletedOnIg, setDeletedOnIg] = useState(false);

  useEffect(() => {
    setCaption(post.caption);
    setTags(post.hashtags.join(", "));
    setReWhen(toLocalInput(post.scheduledAt));
  }, [post.id, post.caption, post.hashtags, post.scheduledAt]);

  const isLive = post.status === "published";
  const isScheduled = post.status === "scheduled";
  const canPublish = (post.status === "ready" || post.status === "failed") && Boolean(post.video);
  const captionLocked = isLive && !caps.editPublished;
  const tagList = tags.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean);
  const full = fullCaption({ caption, hashtags: tagList });
  const dirty = caption !== post.caption || tagList.join(",") !== post.hashtags.join(",");
  const folder = `content/${post.channel}/${post.slug}/`;
  const video = mediaUrl(post, post.video);
  const cover = coverUrl(post);

  const deleteCopy = isScheduled
    ? "The reel is cancelled at the posting provider so it won't go live, then its folder (video, cover, post.json) is deleted from your machine."
    : isLive
      ? caps.deletePublished
        ? "The reel is removed from Instagram and its folder is deleted from your machine."
        : "Instagram doesn't let the posting API delete live reels. Delete it in the Instagram app first; this only removes it from ReelDesk and your disk."
      : "The folder with the video, cover and post.json is permanently deleted from your machine.";

  return (
    <>
      <SheetHeader className="pr-12">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="size-2 rounded-full" style={{ background: channelColor(post.channel) }} />
          {channel?.handle ?? post.channel}
          {channel?.client && <span>· {channel.client}</span>}
          {post.source === "imported" && <span className="rounded bg-muted px-1.5">imported</span>}
        </div>
        <SheetTitle className="line-clamp-2 text-lg leading-snug">{post.title || post.caption.split("\n")[0]}</SheetTitle>
        <SheetDescription className="flex flex-wrap items-center gap-2">
          <StatusBadge status={post.status} />
          {isScheduled && (
            <span className="flex items-center gap-1 text-xs">
              <HugeiconsIcon icon={Clock01Icon} size={12} /> {formatDateTime(post.scheduledAt)}
            </span>
          )}
          <span className="font-mono text-xs">{post.slug}</span>
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto px-5 pb-6 scrollbar-thin">
        <div className="grid gap-5 sm:grid-cols-[200px_1fr]">
          <div className="mx-auto grid w-48 content-start gap-3 sm:w-full">
            <div className="overflow-hidden rounded-xl border bg-black">
              {video ? (
                <video key={post.id} src={video} poster={cover} className="aspect-[9/16] w-full object-cover" controls playsInline preload="metadata" />
              ) : cover ? (
                <img src={cover} alt="" className="aspect-[9/16] w-full object-cover" />
              ) : (
                <div className="aspect-[9/16]" />
              )}
            </div>
            {post.postUrl && (
              <Button variant="outline" size="sm" asChild>
                <a href={post.postUrl} target="_blank" rel="noreferrer">
                  <HugeiconsIcon icon={LinkSquare02Icon} size={15} /> Open on Instagram
                </a>
              </Button>
            )}
            {(isLive || isScheduled) && (
              <Button variant="ghost" size="sm" disabled={sync.isPending} onClick={() => sync.mutate(post)}>
                <HugeiconsIcon icon={Refresh01Icon} size={15} className={cn(sync.isPending && "animate-spin")} /> Sync status & analytics
              </Button>
            )}
            {post.stats && (
              <div className="grid grid-cols-3 gap-1.5 text-center">
                {[
                  { icon: EyeIcon, v: post.stats.views, l: "Views" },
                  { icon: FavouriteIcon, v: post.stats.likes, l: "Likes" },
                  { icon: Comment01Icon, v: post.stats.comments, l: "Comments" },
                ].map((s) => (
                  <div key={s.l} className="rounded-lg bg-muted px-1 py-2">
                    <HugeiconsIcon icon={s.icon} size={14} className="mx-auto text-muted-foreground" />
                    <div className="mt-1 text-sm font-semibold tabular-nums">{compact(s.v)}</div>
                    <div className="text-[10px] text-muted-foreground">{s.l}</div>
                  </div>
                ))}
              </div>
            )}
            {post.stats?.updatedAt && <p className="text-center text-[10px] text-muted-foreground">Stats synced {formatDateTime(post.stats.updatedAt)}</p>}
          </div>

          <Tabs defaultValue={canPublish ? "publish" : "details"} className="min-w-0">
            <TabsList className="w-full">
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="publish">{isScheduled ? "Schedule" : "Publish"}</TabsTrigger>
              <TabsTrigger value="files">Files</TabsTrigger>
            </TabsList>

            {/* ---------------------------------------------- details */}
            <TabsContent value="details" className="mt-4 grid gap-4">
              {post.error && (
                <div className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                  <HugeiconsIcon icon={AlertCircleIcon} size={16} className="mt-0.5 shrink-0" />
                  {post.error}
                </div>
              )}
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="caption">Caption</Label>
                  <span className={cn("text-xs tabular-nums text-muted-foreground", full.length > 2200 && "text-destructive")}>{full.length}/2200</span>
                </div>
                <Textarea id="caption" value={caption} onChange={(e) => setCaption(e.target.value)} disabled={captionLocked} className="min-h-36" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="tags">Hashtags</Label>
                <Input id="tags" value={tags} onChange={(e) => setTags(e.target.value)} disabled={captionLocked} placeholder="claudecode, ai, devtools" />
                <p className="text-xs text-muted-foreground">Comma separated, without #. Added to the end of the caption when posting.</p>
              </div>
              {captionLocked ? (
                <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                  This reel is live. Instagram doesn't allow editing a published caption through the posting API, so edit it in the Instagram app.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button disabled={!dirty || edit.isPending || full.length > 2200} onClick={() => edit.mutate({ post, patch: { caption, hashtags: tagList } })}>
                    {edit.isPending && <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />}
                    {isScheduled ? "Save & update schedule" : "Save changes"}
                  </Button>
                  {post.status === "draft" && (
                    <Button variant="outline" onClick={() => edit.mutate({ post, patch: { status: "ready" } })}>
                      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} /> Approve · mark ready
                    </Button>
                  )}
                  {(post.status === "ready" || post.status === "failed") && (
                    <Button variant="ghost" onClick={() => edit.mutate({ post, patch: { status: "draft" } })}>
                      <HugeiconsIcon icon={FileEditIcon} size={16} /> Move back to draft
                    </Button>
                  )}
                </div>
              )}
              {isScheduled && <p className="text-xs text-muted-foreground">Caption edits on a scheduled reel are pushed to the posting provider too.</p>}
            </TabsContent>

            {/* ---------------------------------------------- publish / schedule */}
            <TabsContent value="publish" className="mt-4 grid gap-4">
              {isLive && (
                <div className="rounded-lg border border-success/30 bg-success/10 p-3 text-sm">
                  Published {post.publishedAt ? formatDateTime(post.publishedAt) : ""}. {post.postUrl ? "" : "Sync to fetch the Instagram link."}
                </div>
              )}
              {post.status === "draft" && <div className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">Approve this draft on the Details tab before publishing.</div>}
              {!post.video && !isLive && <div className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">This post has no video file in its folder.</div>}

              {isScheduled ? (
                <>
                  <div className="grid gap-3 rounded-xl border border-info/30 bg-info/5 p-4">
                    <div className="flex items-center gap-2 font-medium">
                      <HugeiconsIcon icon={Calendar03Icon} size={16} /> Reschedule
                    </div>
                    <p className="text-sm text-muted-foreground">The provider holds this reel and posts it at the time below ({channel?.timezone}). Your laptop can be off.</p>
                    <Input type="datetime-local" value={reWhen} onChange={(e) => setReWhen(e.target.value)} />
                    <Button className="w-full sm:w-fit" disabled={edit.isPending || !caps.updateScheduled} onClick={() => edit.mutate({ post, patch: { scheduledAt: `${reWhen}:00` } })}>
                      {edit.isPending && <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />}
                      Save new time
                    </Button>
                  </div>
                  <div className="grid gap-3 rounded-xl border p-4">
                    <div className="flex items-center gap-2 font-medium">
                      <HugeiconsIcon icon={Cancel01Icon} size={16} /> Cancel schedule
                    </div>
                    <p className="text-sm text-muted-foreground">Stops it from going live and moves it back to Ready. The files stay.</p>
                    <Button variant="outline" className="w-full sm:w-fit" onClick={() => setConfirmCancel(true)}>
                      Cancel schedule
                    </Button>
                  </div>
                </>
              ) : (
                !isLive && (
                  <>
                    <div className="grid gap-3 rounded-xl border p-4">
                      <div className="flex items-center gap-2 font-medium">
                        <HugeiconsIcon icon={SentIcon} size={16} /> Publish now
                      </div>
                      <p className="text-sm text-muted-foreground">Uploads the MP4, cover and caption to Instagram as a Reel.</p>
                      <Button disabled={!canPublish || publish.isPending} onClick={() => setConfirmPublish(true)} className="w-full sm:w-fit">
                        {publish.isPending && <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />}
                        Publish to Instagram
                      </Button>
                    </div>
                    <div className="grid gap-3 rounded-xl border p-4">
                      <div className="flex items-center gap-2 font-medium">
                        <HugeiconsIcon icon={Calendar03Icon} size={16} /> Schedule
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="when">Date and time · {channel?.timezone ?? "UTC"}</Label>
                        <Input id="when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} disabled={!canPublish} />
                      </div>
                      <Button variant="outline" disabled={!canPublish || !when || publish.isPending} onClick={() => publish.mutate({ post, scheduledAt: `${when}:00` })} className="w-full sm:w-fit">
                        Schedule reel
                      </Button>
                    </div>
                  </>
                )
              )}
            </TabsContent>

            {/* ---------------------------------------------- files */}
            <TabsContent value="files" className="mt-4 grid gap-3 text-sm">
              {[
                ["Folder", folder],
                ["Video", post.video ?? "— (imported from Instagram)"],
                ["Cover", post.banner ?? "—"],
                ["Created", formatDateTime(post.createdAt)],
                ["Scheduled", formatDateTime(post.scheduledAt)],
                ["Published", formatDateTime(post.publishedAt)],
                ["Provider ref", post.providerRef ? `${post.providerRef} (${post.providerRefKind ?? "request"})` : "—"],
                ["Instagram ID", post.platformPostId ?? "—"],
              ].map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-4 border-b pb-2 last:border-0">
                  <span className="text-muted-foreground">{k}</span>
                  <span className="truncate text-right font-mono text-xs">{v}</span>
                </div>
              ))}
              {post.meta && Object.keys(post.meta).length > 0 && (
                <div className="grid gap-1 rounded-lg bg-muted/60 p-3 font-mono text-[11px]">
                  {Object.entries(post.meta).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3">
                      <span className="text-muted-foreground">{k}</span>
                      <span className="truncate">{String(v)}</span>
                    </div>
                  ))}
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                className="w-fit"
                onClick={async () => ((await copyText(folder)) ? toast.success("Path copied") : toast.error("Clipboard blocked"))}
              >
                <HugeiconsIcon icon={Folder01Icon} size={15} /> Copy folder path
              </Button>
            </TabsContent>
          </Tabs>
        </div>

        <div className="mt-8 flex flex-col gap-3 rounded-xl border border-destructive/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-sm font-medium">Delete reel</div>
            <div className="text-xs text-muted-foreground">{isScheduled ? "Cancels the schedule, then deletes the files." : isLive ? "Removes it from ReelDesk. Delete on Instagram separately." : "Deletes the folder from your machine."}</div>
          </div>
          <Button variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
            <HugeiconsIcon icon={Delete02Icon} size={15} /> Delete
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmPublish}
        onOpenChange={setConfirmPublish}
        destructive={false}
        title={`Publish to ${channel?.handle ?? post.channel} now?`}
        description="This sends the reel to Instagram right away. Instagram's API doesn't let ReelDesk delete it afterwards."
        confirmLabel="Publish"
        onConfirm={() => publish.mutateAsync({ post })}
      />
      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this scheduled reel?"
        description={`It won't go live on ${formatDateTime(post.scheduledAt)}. The reel moves back to Ready and its files stay on disk.`}
        confirmLabel="Cancel schedule"
        onConfirm={() => cancel.mutateAsync(post)}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={(o) => {
          setConfirmDelete(o);
          if (!o) setDeletedOnIg(false);
        }}
        title="Delete this reel?"
        description={deleteCopy}
        confirmLabel={isScheduled ? "Cancel & delete" : "Delete permanently"}
        disabled={isLive && !caps.deletePublished && !deletedOnIg}
        onConfirm={async () => {
          await del.mutateAsync({ post, localOnly: isLive && !caps.deletePublished });
          onClose();
        }}
      >
        {isLive && !caps.deletePublished && (
          <div className="grid gap-2">
            {post.postUrl && (
              <Button variant="outline" size="sm" asChild className="w-fit">
                <a href={post.postUrl} target="_blank" rel="noreferrer">
                  <HugeiconsIcon icon={LinkSquare02Icon} size={15} /> Open the reel on Instagram
                </a>
              </Button>
            )}
            <CheckRow checked={deletedOnIg} onChange={setDeletedOnIg} label="I understand it stays live on Instagram until I delete it there" />
          </div>
        )}
        <p className="text-xs text-muted-foreground">This can't be undone.</p>
      </ConfirmDialog>
    </>
  );
}

export function PostSheetProvider({ children }: { children: ReactNode }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const { allPosts } = useChannelContext();
  const post = allPosts.find((p) => p.id === openId);

  return (
    <Ctx.Provider value={{ open: setOpenId }}>
      {children}
      <Sheet open={Boolean(openId)} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent side="right" className="sm:max-w-2xl">
          {post ? (
            <PostDetail post={post} onClose={() => setOpenId(null)} />
          ) : (
            <SheetHeader>
              <SheetTitle>Reel not found</SheetTitle>
              <SheetDescription>It may have been moved or deleted on disk.</SheetDescription>
            </SheetHeader>
          )}
        </SheetContent>
      </Sheet>
    </Ctx.Provider>
  );
}
