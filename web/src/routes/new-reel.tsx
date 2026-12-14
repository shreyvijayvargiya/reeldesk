import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Video01Icon,
  Image01Icon,
  FileEditIcon,
  CheckmarkCircle02Icon,
  SentIcon,
  Calendar03Icon,
  Cancel01Icon,
  AiChat02Icon,
  Copy01Icon,
  Loading03Icon,
  AlertCircleIcon,
  ArrowLeft01Icon,
  Upload04Icon,
} from "@hugeicons/core-free-icons";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { cn, copyText } from "@/lib/utils";
import { uploadReel } from "@/lib/api";
import { buildReelPrompt } from "@/lib/prompt";
import { Page, PageHeader } from "@/components/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Progress } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { channelColor, useChannelContext } from "@/components/channel-provider";
import { usePostSheet } from "@/components/post-sheet";

type Action = "draft" | "ready" | "publish" | "schedule";
const ACTIONS: { id: Action; label: string; hint: string; icon: IconSvgElement }[] = [
  { id: "draft", label: "Save as draft", hint: "Needs approval before it can post", icon: FileEditIcon },
  { id: "ready", label: "Save as ready", hint: "Approved; publish or schedule later", icon: CheckmarkCircle02Icon },
  { id: "publish", label: "Publish now", hint: "Uploads to Instagram right away", icon: SentIcon },
  { id: "schedule", label: "Schedule", hint: "The provider posts it at your time", icon: Calendar03Icon },
];

const pad = (n: number) => String(n).padStart(2, "0");
function defaultWhen(date?: string) {
  const d = date ? new Date(`${date}T19:00:00`) : new Date(Date.now() + 864e5);
  if (!date) d.setHours(19, 0, 0, 0);
  if (d.getTime() < Date.now() + 5 * 60e3) d.setTime(Date.now() + 60 * 60e3);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function toJpeg(source: CanvasImageSource, w: number, h: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(source, 0, 0, w, h);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Could not encode JPEG"))), "image/jpeg", 0.9));
}

function useObjectUrl(blob?: Blob | null) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  return url;
}

function Dropzone({ accept, onFile, icon, title, hint, className }: { accept: string; onFile: (f: File) => void; icon: IconSvgElement; title: string; hint: string; className?: string }) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <button
      type="button"
      onClick={() => input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files[0];
        if (f) onFile(f);
      }}
      className={cn(
        "flex w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors hover:border-foreground/30 hover:bg-accent/40",
        over && "border-brand bg-brand/10",
        className,
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-xl bg-muted">
        <HugeiconsIcon icon={icon} size={22} />
      </span>
      <span className="grid gap-1">
        <span className="font-medium">{title}</span>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </span>
      <input ref={input} type="file" accept={accept} className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
    </button>
  );
}

export function NewReelPage() {
  const search = useSearch({ from: "/new" });
  const navigate = useNavigate();
  const qc = useQueryClient();
  const sheet = usePostSheet();
  const { channels, selected } = useChannelContext();

  const [video, setVideo] = useState<File | null>(null);
  const [meta, setMeta] = useState<{ w: number; h: number; d: number } | null>(null);
  const [cover, setCover] = useState<Blob | null>(null);
  const [coverMode, setCoverMode] = useState<"frame" | "upload">("frame");
  const [frameAt, setFrameAt] = useState(1);
  const [channel, setChannel] = useState(search.channel ?? (selected !== "all" ? selected : ""));
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [action, setAction] = useState<Action>(search.date ? "schedule" : "ready");
  const [when, setWhen] = useState(() => defaultWhen(search.date));
  const [progress, setProgress] = useState<number | null>(null);
  const [topic, setTopic] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);

  const ch = channels.find((c) => c.id === (channel || channels[0]?.id));
  useEffect(() => {
    if (!channel && channels[0]) setChannel(channels[0].id);
  }, [channel, channels]);
  useEffect(() => {
    if (ch?.client && !search.date) setAction("draft");
  }, [ch?.client, search.date]);

  const videoUrl = useObjectUrl(video);
  const coverUrl = useObjectUrl(cover);
  const full = [caption.trim(), tags.map((t) => `#${t}`).join(" ")].filter(Boolean).join("\n\n");

  const captureFrame = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    setCover(await toJpeg(v, v.videoWidth, v.videoHeight));
  };

  const onVideo = (f: File) => {
    if (!/\.(mp4|mov)$/i.test(f.name) && !/^video\/(mp4|quicktime)$/.test(f.type)) return toast.error("Use an MP4 or MOV file");
    setVideo(f);
    setCover(null);
    setCoverMode("frame");
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
  };

  const onCoverFile = async (f: File) => {
    if (!f.type.startsWith("image/")) return toast.error("Use a JPEG, PNG or WebP image");
    const bmp = await createImageBitmap(f);
    setCover(f.type === "image/jpeg" ? f : await toJpeg(bmp, bmp.width, bmp.height));
  };

  const addTag = (raw: string) => {
    const next = raw
      .split(/[\s,]+/)
      .map((t) => t.replace(/^#/, "").trim())
      .filter(Boolean);
    if (next.length) setTags((t) => Array.from(new Set([...t, ...next])));
    setTagDraft("");
  };

  const warnings = [
    meta && Math.abs(meta.w / meta.h - 9 / 16) > 0.02 && `Video is ${meta.w}×${meta.h}. Reels look best at 9:16 (1080×1920).`,
    meta && meta.d < 3 && "Instagram rejects reels shorter than 3 seconds.",
    meta && meta.d > 900 && "Reels published through the API can be at most 15 minutes.",
    full.length > 2200 && `Caption is ${full.length}/2200 characters including hashtags.`,
  ].filter(Boolean) as string[];

  const canSubmit = Boolean(video && ch && caption.trim() && full.length <= 2200 && progress === null && (action !== "schedule" || when));

  const submit = async () => {
    if (!video || !ch) return;
    const form = new FormData();
    form.set("channel", ch.id);
    form.set("title", title);
    form.set("caption", caption);
    form.set("hashtags", tags.join(","));
    form.set("action", action);
    if (action === "schedule") form.set("scheduledAt", `${when}:00`);
    form.set("video", video, video.name);
    let c = cover;
    if (!c && videoRef.current?.videoWidth) c = await toJpeg(videoRef.current, videoRef.current.videoWidth, videoRef.current.videoHeight);
    if (c) form.set("cover", c, "cover.jpg");
    setProgress(0);
    try {
      const post = await uploadReel(form, setProgress);
      await qc.invalidateQueries({ queryKey: ["posts"] });
      if (post.status === "failed") toast.error("Saved, but publishing failed", { description: post.error });
      else
        toast.success(
          post.status === "scheduled" ? "Reel scheduled" : post.status === "published" ? "Sent to Instagram" : `Saved as ${post.status}`,
          { description: `content/${post.id}/` },
        );
      navigate({ to: "/posts" });
      setTimeout(() => sheet.open(post.id), 300);
    } catch (e) {
      toast.error("Upload failed", { description: (e as Error).message });
      setProgress(null);
    }
  };

  const submitLabel = { draft: "Save draft", ready: "Save reel", publish: "Upload & publish now", schedule: "Upload & schedule" }[action];

  return (
    <Page className="max-w-6xl">
      <PageHeader
        title="New reel"
        description="Upload a video, pick a cover, write the caption, then save, publish or schedule. Files are saved to content/ on your machine."
        actions={
          <Button variant="ghost" asChild>
            <Link to="/posts">
              <HugeiconsIcon icon={ArrowLeft01Icon} size={16} /> Back to posts
            </Link>
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_1fr]">
        {/* ------------------------------------------------ media */}
        <div className="grid content-start gap-4">
          <Card className="gap-4">
            <CardHeader>
              <CardTitle>Video</CardTitle>
              <CardDescription>MP4 or MOV · 9:16 · 3s to 15min</CardDescription>
            </CardHeader>
            <CardContent>
              {!video ? (
                <Dropzone accept="video/mp4,video/quicktime,.mp4,.mov" onFile={onVideo} icon={Video01Icon} title="Drop your reel here" hint="or click to choose a file" className="aspect-[9/16] max-h-[440px]" />
              ) : (
                <div className="grid gap-3">
                  <div className="relative mx-auto w-full max-w-[280px] overflow-hidden rounded-xl border bg-black">
                    <video
                      ref={videoRef}
                      src={videoUrl}
                      className="aspect-[9/16] w-full object-contain"
                      controls
                      playsInline
                      muted
                      onLoadedMetadata={(e) => {
                        const v = e.currentTarget;
                        setMeta({ w: v.videoWidth, h: v.videoHeight, d: v.duration });
                        v.currentTime = Math.min(1, v.duration / 2);
                        setFrameAt(Math.min(1, v.duration / 2));
                      }}
                      onSeeked={() => coverMode === "frame" && captureFrame()}
                    />
                    <button
                      onClick={() => {
                        setVideo(null);
                        setMeta(null);
                        setCover(null);
                      }}
                      className="absolute top-2 right-2 rounded-full bg-black/60 p-1.5 text-white backdrop-blur hover:bg-black/80"
                      aria-label="Remove video"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} size={14} />
                    </button>
                  </div>
                  <div className="truncate text-center text-xs text-muted-foreground">
                    {video.name} · {(video.size / 1e6).toFixed(1)} MB{meta && ` · ${meta.w}×${meta.h} · ${meta.d.toFixed(1)}s`}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="gap-4">
            <CardHeader>
              <CardTitle>Cover</CardTitle>
              <CardDescription>Shown on your profile grid. Saved as a 9:16 JPEG.</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs value={coverMode} onValueChange={(v) => setCoverMode(v as "frame" | "upload")}>
                <TabsList className="w-full">
                  <TabsTrigger value="frame">From video</TabsTrigger>
                  <TabsTrigger value="upload">Upload image</TabsTrigger>
                </TabsList>
                <TabsContent value="frame" className="mt-3 grid gap-3">
                  {meta ? (
                    <>
                      <input
                        type="range"
                        min={0}
                        max={meta.d}
                        step={0.1}
                        value={frameAt}
                        onChange={(e) => {
                          const t = Number(e.target.value);
                          setFrameAt(t);
                          if (videoRef.current) videoRef.current.currentTime = t;
                        }}
                        className="w-full accent-[var(--brand)]"
                        aria-label="Cover frame time"
                      />
                      <p className="text-xs text-muted-foreground">Drag to pick the frame at {frameAt.toFixed(1)}s.</p>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Add a video to pick a frame.</p>
                  )}
                </TabsContent>
                <TabsContent value="upload" className="mt-3">
                  <Dropzone accept="image/jpeg,image/png,image/webp" onFile={onCoverFile} icon={Image01Icon} title="Drop a cover image" hint="1080×1920 JPEG works best" />
                </TabsContent>
              </Tabs>
              {coverUrl && <img src={coverUrl} alt="Cover preview" className="mx-auto mt-4 aspect-[9/16] w-32 rounded-lg border object-cover" />}
            </CardContent>
          </Card>
        </div>

        {/* ------------------------------------------------ details */}
        <div className="grid content-start gap-4">
          <Card className="gap-4">
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="nr-channel">Channel</Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3 size-2.5 -translate-y-1/2 rounded-full" style={{ background: ch ? channelColor(ch.id) : "transparent" }} />
                    <select
                      id="nr-channel"
                      value={ch?.id ?? ""}
                      onChange={(e) => setChannel(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-transparent pr-2 pl-8 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 dark:bg-input/30"
                    >
                      {channels.map((c) => (
                        <option key={c.id} value={c.id} className="bg-popover">
                          {c.handle}
                          {c.client ? ` · ${c.client}` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="nr-title">Title (internal)</Label>
                  <Input id="nr-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Used for the folder name" />
                </div>
              </div>

              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="nr-caption">Caption</Label>
                  <span className={cn("text-xs tabular-nums text-muted-foreground", full.length > 2200 && "text-destructive")}>{full.length}/2200</span>
                </div>
                <Textarea
                  id="nr-caption"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder={"Hook in the first line…\n\nThe story.\n\nA question people can answer in the comments 👇"}
                  className="min-h-44"
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="nr-tags">Hashtags</Label>
                <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-input px-2 py-1.5 shadow-xs focus-within:ring-[3px] focus-within:ring-ring/40 dark:bg-input/30">
                  {tags.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs">
                      #{t}
                      <button onClick={() => setTags(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="opacity-60 hover:opacity-100">
                        <HugeiconsIcon icon={Cancel01Icon} size={11} />
                      </button>
                    </span>
                  ))}
                  <input
                    id="nr-tags"
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (["Enter", ",", " "].includes(e.key)) {
                        e.preventDefault();
                        addTag(tagDraft);
                      } else if (e.key === "Backspace" && !tagDraft) setTags(tags.slice(0, -1));
                    }}
                    onBlur={() => tagDraft && addTag(tagDraft)}
                    onPaste={(e) => {
                      e.preventDefault();
                      addTag(e.clipboardData.getData("text"));
                    }}
                    placeholder={tags.length ? "" : "claudecode, ai, webdev"}
                    className="min-w-24 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="gap-4">
            <CardHeader>
              <CardTitle>When</CardTitle>
              <CardDescription>{ch ? `${ch.handle} · ${ch.timezone}` : "Pick a channel"}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ACTIONS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAction(a.id)}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-accent/50",
                      action === a.id && "border-primary bg-accent/60 ring-1 ring-primary",
                    )}
                  >
                    <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted", action === a.id && "bg-primary text-primary-foreground")}>
                      <HugeiconsIcon icon={a.icon} size={16} />
                    </span>
                    <span className="grid gap-0.5">
                      <span className="text-sm font-medium">{a.label}</span>
                      <span className="text-xs text-muted-foreground">{a.hint}</span>
                    </span>
                  </button>
                ))}
              </div>
              {action === "schedule" && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="grid gap-2">
                  <Label htmlFor="nr-when">Date and time · {ch?.timezone ?? "UTC"}</Label>
                  <Input id="nr-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
                </motion.div>
              )}
              {ch?.client && action !== "draft" && (
                <p className="rounded-lg bg-warning/15 p-2.5 text-xs">{ch.client} is a client channel. Reels usually start as drafts for approval.</p>
              )}
            </CardContent>
          </Card>

          {warnings.length > 0 && (
            <div className="grid gap-1.5 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm">
              {warnings.map((w) => (
                <div key={w} className="flex gap-2">
                  <HugeiconsIcon icon={AlertCircleIcon} size={16} className="mt-0.5 shrink-0 text-warning" />
                  {w}
                </div>
              ))}
            </div>
          )}

          <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t bg-background/90 p-4 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
            {progress !== null && (
              <div className="grid gap-1.5">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{progress < 100 ? "Uploading to your machine…" : action === "publish" || action === "schedule" ? "Sending to Instagram…" : "Saving…"}</span>
                  <span className="tabular-nums">{progress}%</span>
                </div>
                <Progress value={progress} indicatorClassName="bg-brand" />
              </div>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
              <Button variant="outline" asChild>
                <Link to="/posts">Cancel</Link>
              </Button>
              <Button onClick={submit} disabled={!canSubmit} size="lg">
                {progress !== null ? <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" /> : <HugeiconsIcon icon={Upload04Icon} size={16} />}
                {submitLabel}
              </Button>
            </div>
          </div>

          <Accordion type="single" collapsible className="rounded-xl border px-4">
            <AccordionItem value="claude">
              <AccordionTrigger>
                <span className="flex items-center gap-2">
                  <HugeiconsIcon icon={AiChat02Icon} size={16} /> Or let Claude Code make the reel
                </span>
              </AccordionTrigger>
              <AccordionContent className="grid gap-3">
                <Input placeholder="Topic, e.g. Why AI agents need sandboxes" value={topic} onChange={(e) => setTopic(e.target.value)} />
                <Textarea readOnly value={buildReelPrompt(ch?.id ?? "my-channel", topic, action === "schedule" ? when : "")} className="min-h-44 font-mono text-xs" />
                <Button
                  variant="outline"
                  className="w-fit"
                  onClick={async () =>
                    (await copyText(buildReelPrompt(ch?.id ?? "my-channel", topic, action === "schedule" ? when : "")))
                      ? toast.success("Prompt copied", { description: "Paste it into Claude Code inside this repo." })
                      : toast.error("Clipboard blocked")
                  }
                >
                  <HugeiconsIcon icon={Copy01Icon} size={15} /> Copy prompt
                </Button>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>
    </Page>
  );
}
