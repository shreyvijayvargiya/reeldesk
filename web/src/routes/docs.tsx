import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  AiChat02Icon,
  Folder01Icon,
  SentIcon,
  Rocket01Icon,
  InformationCircleIcon,
  UserAdd01Icon,
  Upload04Icon,
  Calendar03Icon,
  ChartLineData01Icon,
  Tick02Icon,
  Cancel01Icon,
} from "@hugeicons/core-free-icons";
import { Page } from "@/components/page";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { CodeBlock, Mermaid } from "@/components/code-block";
import { buildReelPrompt } from "@/lib/prompt";

const SECTIONS = [
  ["what", "What is ReelDesk"],
  ["quickstart", "Quickstart"],
  ["channels", "Channels: add, connect, remove"],
  ["create", "Create a reel"],
  ["publish", "Publish & schedule"],
  ["manage", "Edit, cancel, delete"],
  ["calendar", "Calendar"],
  ["analytics", "Analytics & import"],
  ["claude", "Claude Code & MCP"],
  ["architecture", "Architecture"],
  ["folder", "Folders & post.json"],
  ["api", "REST API"],
  ["providers", "Providers & limits"],
  ["faq", "FAQ"],
] as const;

const ARCH = `flowchart LR
  A["You in the dashboard"] -- "upload · publish · schedule" --> E
  B["Claude Code"] -- "MCP tools" --> D["MCP server<br/>mcp/server.ts"]
  E["Hono API :8787"] --> S["actions.ts<br/>one set of rules"]
  D --> S
  S --> C[("content/&lt;channel&gt;/&lt;slug&gt;/<br/>video.mp4 · banner.jpg · post.json")]
  S --> G["Upload-Post API"]
  G --> H["Instagram"]
  G -- "status · analytics · media" --> S`;

const STATES = `stateDiagram-v2
  [*] --> draft: upload / add_post (client channel)
  [*] --> ready: upload / add_post
  draft --> ready: approve
  ready --> draft: move back
  ready --> scheduled: schedule
  ready --> published: publish now
  ready --> failed: provider rejected
  failed --> ready: fix and retry
  scheduled --> ready: cancel schedule
  scheduled --> scheduled: reschedule / edit caption
  scheduled --> published: provider posts it (sync)
  published --> [*]`;

const CONNECT = `sequenceDiagram
  actor You
  participant RD as ReelDesk
  participant UP as Upload-Post
  participant IG as Instagram
  You->>RD: Add channel (@handle, timezone)
  You->>RD: Connect Instagram
  RD->>UP: create profile + generate-jwt
  UP-->>RD: access_url (valid 48h)
  RD->>You: opens connect page in a new tab
  You->>UP: log in, approve Instagram
  UP->>IG: Instagram Login
  You->>RD: Import last 30 days
  RD->>UP: GET media + post analytics
  RD->>RD: writes content/<channel>/<date-slug>/post.json`;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t pt-8 first:border-0 first:pt-0">
      <h2 className="mb-3 text-xl font-bold tracking-tight">{title}</h2>
      <div className="grid gap-4 text-sm leading-relaxed text-foreground/90 [&>*]:min-w-0 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[12px]">{children}</div>
    </section>
  );
}

function Step({ n, icon, title, children }: { n: number; icon: IconSvgElement; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{n}</span>
        <span className="mt-1 w-px flex-1 bg-border" />
      </div>
      <div className="grid min-w-0 flex-1 gap-1 pb-5">
        <div className="flex items-center gap-2 font-semibold">
          <HugeiconsIcon icon={icon} size={16} /> {title}
        </div>
        <div className="text-muted-foreground">{children}</div>
      </div>
    </div>
  );
}

function Feature({ icon, title, body }: { icon: IconSvgElement; title: string; body: string }) {
  return (
    <Card className="gap-2 py-4">
      <CardContent className="grid gap-2 px-4">
        <span className="flex size-9 items-center justify-center rounded-lg bg-brand/20"><HugeiconsIcon icon={icon} size={18} /></span>
        <div className="font-semibold">{title}</div>
        <p className="text-sm text-muted-foreground">{body}</p>
      </CardContent>
    </Card>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border scrollbar-thin">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>{head.map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t align-top">{r.map((c, j) => <td key={j} className="px-3 py-2">{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Y = () => <HugeiconsIcon icon={Tick02Icon} size={16} className="text-success" />;
const N = () => <HugeiconsIcon icon={Cancel01Icon} size={16} className="text-destructive" />;

const ENDPOINTS: [string, string, string, string][] = [
  ["GET", "/api/health", "Server status, provider name, API key set, provider capabilities.", "curl localhost:8787/api/health"],
  ["GET", "/api/provider/profiles", "Profiles on your Upload-Post key (valid providerUser values).", "curl localhost:8787/api/provider/profiles"],
  ["GET", "/api/channels", "All channels from content/channels.json.", "curl localhost:8787/api/channels"],
  ["POST", "/api/channels", "Add a channel: { handle, timezone, client?, color?, providerUser? }.", `curl -X POST localhost:8787/api/channels -H 'content-type: application/json' \\\n  -d '{"handle":"@yourbrand","timezone":"Asia/Kolkata"}'`],
  ["PATCH", "/api/channels/:id", "Edit handle, timezone, client, color or providerUser.", `curl -X PATCH localhost:8787/api/channels/yourbrand -H 'content-type: application/json' -d '{"timezone":"UTC"}'`],
  ["DELETE", "/api/channels/:id", "Remove a channel. Query: cancelScheduled (default true), deleteFiles, deleteProfile.", "curl -X DELETE 'localhost:8787/api/channels/yourbrand?deleteFiles=true'"],
  ["POST", "/api/channels/:id/connect", "Create/find the provider profile and get an Instagram connect link (48h).", "curl -X POST localhost:8787/api/channels/yourbrand/connect"],
  ["POST", "/api/channels/:id/import?days=30", "Import Instagram posts from the last N days with covers and analytics.", "curl -X POST 'localhost:8787/api/channels/yourbrand/import?days=30'"],
  ["GET", "/api/channels/:id/analytics", "Account analytics (followers, reach, views, likes…), saved to channels.json.", "curl localhost:8787/api/channels/yourbrand/analytics"],
  ["POST", "/api/channels/:id/sync", "Sync status + analytics for every scheduled/published post in the channel.", "curl -X POST localhost:8787/api/channels/yourbrand/sync"],
  ["GET", "/api/posts?channel=", "Every post.json, newest first.", "curl 'localhost:8787/api/posts?channel=yourbrand'"],
  ["POST", "/api/posts", "Multipart upload: video, cover, channel, caption, hashtags, title, action (draft|ready|publish|schedule), scheduledAt.", `curl -X POST localhost:8787/api/posts \\\n  -F channel=yourbrand -F caption='Hook line' -F hashtags='ai,dev' \\\n  -F action=schedule -F scheduledAt=2026-12-20T19:00:00 \\\n  -F video=@reel.mp4 -F cover=@cover.jpg`],
  ["PATCH", "/api/posts/:channel/:slug", "Edit caption/hashtags/title, draft↔ready, or { scheduledAt } to reschedule. Scheduled posts are updated at the provider too.", `curl -X PATCH localhost:8787/api/posts/yourbrand/my-reel -H 'content-type: application/json' -d '{"caption":"New hook"}'`],
  ["POST", "/api/posts/:channel/:slug/publish", "Publish now, or schedule with { scheduledAt }.", `curl -X POST localhost:8787/api/posts/yourbrand/my-reel/publish -H 'content-type: application/json' -d '{"scheduledAt":"2026-12-20T19:00:00"}'`],
  ["POST", "/api/posts/:channel/:slug/cancel", "Cancel a scheduled post at the provider; it goes back to ready.", "curl -X POST localhost:8787/api/posts/yourbrand/my-reel/cancel"],
  ["POST", "/api/posts/:channel/:slug/sync", "Refresh status (scheduled → published/failed), Instagram URL and analytics.", "curl -X POST localhost:8787/api/posts/yourbrand/my-reel/sync"],
  ["DELETE", "/api/posts/:channel/:slug", "Delete the folder. Scheduled → cancelled first. Published → requires ?localOnly=true (Instagram can't be deleted via API).", "curl -X DELETE 'localhost:8787/api/posts/yourbrand/my-reel'"],
  ["GET", "/media/:channel/:slug/:file", "Streams the video or cover from disk.", "curl -I localhost:8787/media/yourbrand/my-reel/video.mp4"],
];

const METHOD_TONE: Record<string, string> = {
  GET: "bg-info/15 text-info",
  POST: "bg-success/15 text-success",
  PATCH: "bg-warning/20 text-warning",
  DELETE: "bg-destructive/15 text-destructive",
};

const TOOLS: [string, string, string][] = [
  ["list_channels", "—", "Channels from channels.json"],
  ["list_posts", "channel?, status?", "Posts, newest first"],
  ["add_post", "channel, caption, hashtags, slug? | video_path?, cover_path?, status?", "Register files already in content/, or copy a video from anywhere on disk"],
  ["update_post", "channel, slug, caption?, hashtags?, title?, status?", "Edit; pushed to the provider when scheduled"],
  ["reschedule_post", "channel, slug, scheduledAt", "Move a scheduled reel"],
  ["publish_post", "channel, slug", "Post now (asks you first)"],
  ["schedule_post", "channel, slug, scheduledAt", "Schedule in the channel timezone"],
  ["cancel_schedule", "channel, slug", "Cancel at the provider → ready"],
  ["delete_post", "channel, slug, local_only?", "Delete; cancels scheduled first; live reels need local_only"],
  ["sync_post", "channel, slug", "Status, Instagram URL, analytics"],
  ["sync_channel", "channel", "Sync every scheduled/published reel"],
  ["channel_analytics", "channel", "Followers, reach, views, likes…"],
  ["add_channel", "handle, timezone?, client?, color?", "New channel"],
  ["connect_channel", "channel", "Connect link for Instagram"],
  ["import_recent_posts", "channel, days?", "Pull the last N days from Instagram"],
  ["remove_channel", "channel, delete_files?, cancel_scheduled?, delete_profile?", "Remove (asks you first)"],
];

export function DocsPage() {
  return (
    <Page className="max-w-6xl">
      <div className="grid gap-10 xl:grid-cols-[1fr_210px]">
        <article className="grid min-w-0 gap-10">
          <header>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
              <HugeiconsIcon icon={InformationCircleIcon} size={13} /> Guide · v0.2
            </div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">ReelDesk: the Instagram CRM that lives in a folder</h1>
            <p className="mt-2 max-w-2xl text-muted-foreground">
              Upload reels, publish or schedule them, see them on a calendar, pull analytics, and manage several Instagram accounts. Everything is stored as files on your machine. No database, no login, open source.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild>
                <Link to="/new">Create a reel</Link>
              </Button>
              <Button variant="outline" asChild>
                <a href="#quickstart">Quickstart</a>
              </Button>
            </div>
          </header>

          <Section id="what" title="What is ReelDesk">
            <div className="grid gap-3 sm:grid-cols-3">
              <Feature icon={Upload04Icon} title="Upload or generate" body="Drop an MP4 in the dashboard, or let Claude Code render one and register it over MCP." />
              <Feature icon={Folder01Icon} title="Stored as folders" body="Each reel is a folder with video.mp4, banner.jpg and post.json. Commit it, sync it, zip it for a client." />
              <Feature icon={SentIcon} title="Posted through one API" body="Publish now or schedule through Upload-Post. Scheduled reels go live even if your laptop is off." />
            </div>
            <p>It's built for solo creators with several accounts, video editors delivering reels to clients, and agencies running one channel per client.</p>
          </Section>

          <Section id="quickstart" title="Quickstart">
            <div>
              <Step n={1} icon={Rocket01Icon} title="Install and run">
                <CodeBlock lang="bash" code={`git clone https://github.com/shreyvijayvargiya/reeldesk\ncd reeldesk && npm run setup\ncp .env.example .env     # add UPLOAD_POST_API_KEY\nnpm run dev              # dashboard on :5173, API on :8787`} />
              </Step>
              <Step n={2} icon={UserAdd01Icon} title="Add a channel">
                Click <b>+</b> next to Channels in the sidebar (or the channel dropdown → Add a channel). Enter the @handle and timezone.
              </Step>
              <Step n={3} icon={SentIcon} title="Connect Instagram">
                Press <b>Connect Instagram</b>. A secure Upload-Post page opens; log in with an Instagram Business or Creator account.
              </Step>
              <Step n={4} icon={ChartLineData01Icon} title="Import your last 30 days">
                Pull in recent posts with covers, captions and analytics so the dashboard isn't empty.
              </Step>
              <Step n={5} icon={Upload04Icon} title="Create your first reel">
                <span>
                  Open <Link to="/new" className="underline">New reel</Link>, drop a video, pick a cover frame, write the caption, then publish or schedule.
                </span>
              </Step>
            </div>
          </Section>

          <Section id="channels" title="Channels: add, connect, remove">
            <Mermaid chart={CONNECT} />
            <ul className="grid list-disc gap-1.5 pl-5">
              <li><b>Add:</b> creates an entry in <code>content/channels.json</code> and a folder <code>content/&lt;id&gt;/</code>.</li>
              <li><b>Connect:</b> creates (or finds) your Upload-Post profile and opens its connect link. The profile's username is saved as <code>providerUser</code>.</li>
              <li><b>Client channels</b> (with a client name) default new reels to <b>draft</b> so someone approves them first.</li>
              <li><b>Remove</b> (channel page → ⋯ → Remove channel) asks you to type the handle and lets you choose: cancel scheduled reels (recommended), delete the folder, delete the provider profile. Live Instagram posts are never touched.</li>
            </ul>
          </Section>

          <Section id="create" title="Create a reel">
            <p>The New reel page does everything in one place:</p>
            <ul className="grid list-disc gap-1.5 pl-5">
              <li><b>Video:</b> MP4 or MOV. ReelDesk warns if it isn't 9:16, is under 3s, or is over 15 minutes.</li>
              <li><b>Cover:</b> pick any frame from the video with the slider, or upload an image. It's always saved as a JPEG.</li>
              <li><b>Caption & hashtags:</b> live counter for Instagram's 2,200-character limit (hashtags included).</li>
              <li><b>When:</b> Save as draft, Save as ready, Publish now, or Schedule.</li>
            </ul>
            <p>The upload goes to your local server and lands in <code>content/&lt;channel&gt;/&lt;date-title&gt;/</code>. Prefer Claude Code? The same page has a copyable prompt.</p>
          </Section>

          <Section id="publish" title="Publish & schedule">
            <Mermaid chart={STATES} />
            <p>Scheduling hands the reel to the provider with your channel's timezone, so it posts on time without your machine. Press <b>Sync</b> on a post (or Refresh analytics on the channel) to turn scheduled reels into published ones with their Instagram link.</p>
          </Section>

          <Section id="manage" title="Edit, cancel, delete">
            <p>What you can change depends on where the reel is. Every destructive action asks for confirmation first, because none of them can be undone.</p>
            <Table
              head={["Action", "Draft / Ready", "Scheduled", "Published (live)"]}
              rows={[
                ["Edit caption & hashtags", <Y />, <span className="flex items-center gap-1"><Y /> synced to provider</span>, <span className="flex items-center gap-1"><N /> edit in the Instagram app</span>],
                ["Change time", "—", <span className="flex items-center gap-1"><Y /> reschedule</span>, "—"],
                ["Cancel", "—", <span className="flex items-center gap-1"><Y /> back to ready</span>, "—"],
                ["Delete", <span className="flex items-center gap-1"><Y /> deletes folder</span>, <span className="flex items-center gap-1"><Y /> cancels, then deletes</span>, <span className="flex items-center gap-1"><N /> on Instagram · <Y /> in ReelDesk</span>],
              ]}
            />
            <p className="text-muted-foreground">
              Why can't live reels be deleted or edited? Upload-Post connects Instagram with <i>Instagram Login</i>; Meta only allows deleting media through <i>Facebook Login</i>. Delete it in the Instagram app, then remove it here (the confirmation asks you to acknowledge that).
            </p>
          </Section>

          <Section id="calendar" title="Calendar">
            <p>Scheduled and published reels are shown on the day they go live. Hover any day from today on and press <b>+</b> to open New reel with that date pre-filled for scheduling (7:00 PM by default). On phones the calendar becomes an agenda list with an Add button per day.</p>
          </Section>

          <Section id="analytics" title="Analytics & import">
            <ul className="grid list-disc gap-1.5 pl-5">
              <li><b>Per reel:</b> views, likes, comments, reach, saves and shares are saved into <code>post.json → stats</code> when you sync.</li>
              <li><b>Per account:</b> followers, reach, views, likes and comments, shown on the channel page and saved to <code>channels.json → stats</code>.</li>
              <li><b>Import:</b> pulls posts from the last N days (default 30) as <i>imported</i> reels with their cover and Instagram link. Running it again skips duplicates.</li>
            </ul>
          </Section>

          <Section id="claude" title="Claude Code & MCP">
            <p>
              <code>.mcp.json</code> registers the <code>reeldesk</code> MCP server, so Claude Code can do everything the dashboard can. Tools that publish, cancel or delete tell Claude to ask you first.
            </p>
            <Table head={["Tool", "Input", "What it does"]} rows={TOOLS.map(([t, i, d]) => [<code>{t}</code>, <span className="text-muted-foreground">{i}</span>, d])} />
            <CodeBlock lang="Claude Code prompt" code={buildReelPrompt("ihatereading", "Why AI agents need sandboxes", "2026-12-20T19:00")} />
            <CodeBlock lang="more prompts" code={`Add ~/Movies/hyperframes.mp4 to ihatereading with this caption: … and schedule it for Friday 7pm\nMove tomorrow's reel to Sunday 6pm\nCancel the scheduled reel about context-mode\nSync ihatereading and tell me which reel got the most views this month\nAdd a channel @newclient (Europe/London, client: New Client) and give me the connect link`} />
          </Section>

          <Section id="architecture" title="Architecture">
            <Mermaid chart={ARCH} />
            <Table
              head={["Piece", "File", "Job"]}
              rows={[
                ["Store", <code>server/lib/store.ts</code>, "The only code that touches disk. Swap it for a database later."],
                ["Actions", <code>server/lib/actions.ts</code>, "Every operation and its rules. REST and MCP both call these."],
                ["Provider", <code>server/providers/upload-post.ts</code>, "Upload-Post adapter: publish, schedule, cancel, edit, status, analytics, media, connect."],
                ["API", <code>server/index.ts</code>, "Hono REST API + media streaming; serves web/dist in production."],
                ["MCP", <code>mcp/server.ts</code>, "16 tools over stdio for Claude Code."],
                ["Dashboard", <code>web/</code>, "Vite, React, TanStack Router + Query, shadcn/ui, Hugeicons, Framer Motion, Sonner."],
              ]}
            />
          </Section>

          <Section id="folder" title="Folders & post.json">
            <CodeBlock lang="tree" code={`content/\n  channels.json\n  ihatereading/\n    2026-12-14-hyperframes/\n      video.mp4      # 9:16, H.264 + AAC\n      banner.jpg     # cover (JPEG)\n      post.json      # caption, status, schedule, stats`} />
            <CodeBlock lang="post.json" code={`{\n  "id": "ihatereading/2026-12-14-hyperframes",\n  "title": "HyperFrames: your AI agent can now edit videos",\n  "caption": "This video was made with HTML…",\n  "hashtags": ["opensource", "aiagents"],\n  "video": "video.mp4",\n  "banner": "banner.jpg",\n  "status": "scheduled",\n  "scheduledAt": "2026-12-16T19:00:00",\n  "providerRef": "job_123",\n  "providerRefKind": "job",\n  "postUrl": null,\n  "stats": { "views": 48210, "likes": 3120, "comments": 214 },\n  "createdAt": "2026-12-14T10:12:00Z"\n}`} />
          </Section>

          <Section id="api" title="REST API">
            <p>Base URL <code>http://localhost:8787</code>. The dashboard uses these; scripts and other tools can too.</p>
            <Accordion type="single" collapsible className="rounded-xl border px-4">
              {ENDPOINTS.map(([m, path, desc, curl]) => (
                <AccordionItem key={m + path} value={m + path}>
                  <AccordionTrigger>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className={`w-16 shrink-0 rounded px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold ${METHOD_TONE[m]}`}>{m}</span>
                      <span className="truncate font-mono text-xs">{path}</span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="grid gap-3">
                    <p className="text-muted-foreground">{desc}</p>
                    <CodeBlock lang="bash" code={curl} />
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Section>

          <Section id="providers" title="Providers & limits">
            <Table
              head={["Provider", "Status", "Notes"]}
              rows={[
                ["Upload-Post", "Built in (default)", "File upload, scheduling, edit/cancel scheduled, status, analytics, media import, account connect. Can't delete or edit live IG posts."],
                ["Meta Graph API", "Adapter to write", "Facebook Login can delete media; needs a Business/Creator account, a Facebook Page, a Meta app and a public video URL."],
                ["Zernio / Postiz", "Adapter to write", "Implement the PublishProvider interface in server/providers/."],
              ]}
            />
            <ul className="grid list-disc gap-1.5 pl-5 text-muted-foreground">
              <li>Instagram limits API publishing to 100 posts per account per 24 hours.</li>
              <li>Reels must be at least 3 seconds; MP4 with H.264 video and AAC audio works best.</li>
              <li>No auth: run it on your machine or a private box, not the public internet.</li>
            </ul>
          </Section>

          <Section id="faq" title="FAQ">
            <Accordion type="multiple" className="rounded-xl border px-4">
              {[
                ["Does my computer need to be on for scheduled reels?", "No. The provider holds the scheduled reel and posts it at the time. Your machine only needs to be on to upload or schedule."],
                ["Why does publishing say “Username not associated with any profile”?", "Your channel's providerUser doesn't match a profile on your Upload-Post key. Use Connect Instagram on the channel page, or check Settings → Provider profiles for the right username."],
                ["Can I delete a reel that's already on Instagram?", "Not through the API (Instagram Login doesn't allow it). Delete it in the Instagram app, then delete it in ReelDesk; the dialog asks you to confirm you understand."],
                ["Where do analytics come from?", "Upload-Post's analytics endpoints. Sync a reel or refresh the channel; numbers are saved to post.json and channels.json."],
                ["Should I commit videos to git?", "Use Git LFS for MP4s, or keep content/ in a synced drive and gitignore it."],
                ["Can this become a SaaS?", "Yes: replace server/lib/store.ts with a database and add auth. The rest stays the same."],
              ].map(([q, a]) => (
                <AccordionItem key={q} value={q}>
                  <AccordionTrigger>{q}</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Section>
        </article>

        <aside className="hidden xl:block">
          <nav className="sticky top-20 grid gap-0.5 text-sm">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <HugeiconsIcon icon={Calendar03Icon} size={13} /> On this page
            </div>
            {SECTIONS.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="rounded-md px-2 py-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                {label}
              </a>
            ))}
            <div className="mt-3 flex items-center gap-1.5 px-2 text-xs text-muted-foreground">
              <HugeiconsIcon icon={AiChat02Icon} size={13} /> 16 MCP tools
            </div>
          </nav>
        </aside>
      </div>
    </Page>
  );
}
