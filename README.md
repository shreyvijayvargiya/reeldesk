<p align="center">
  <img src="docs/images/banner.png" alt="ReelDesk: an open-source Instagram CRM for Claude Code creators" width="100%" />
</p>

<h1 align="center">ReelDesk</h1>

<p align="center">
  <b>An open-source, local-first Instagram CRM for creators, editors and agencies.</b><br/>
  Upload reels, publish or schedule them, see them on a calendar, pull analytics and manage several Instagram accounts.<br/>
  No database. No auth. Reels live as folders on your machine. One posting API. A 16-tool MCP server for Claude Code.
</p>

<p align="center">
  <img alt="License MIT" src="https://img.shields.io/badge/license-MIT-ffd21f?style=flat-square" />
  <img alt="Node 20+" src="https://img.shields.io/badge/node-%E2%89%A520.12-0d0d0c?style=flat-square" />
  <img alt="MCP tools" src="https://img.shields.io/badge/MCP-16%20tools-0d0d0c?style=flat-square" />
  <img alt="Stack" src="https://img.shields.io/badge/stack-Hono%20%C2%B7%20Vite%20%C2%B7%20shadcn-0d0d0c?style=flat-square" />
</p>

---

## Contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [Quickstart](#quickstart)
- [Get your posting API key](#get-your-posting-api-key-upload-post)
- [Using the dashboard](#using-the-dashboard)
- [What you can change, and when](#what-you-can-change-and-when)
- [Claude Code & MCP](#claude-code--mcp)
- [Architecture](#architecture)
- [Folders & post.json](#folders--postjson)
- [REST API](#rest-api)
- [Environment variables](#environment-variables)
- [Scripts, production & tests](#scripts-production--tests)
- [Limits & roadmap](#limits--roadmap)
- [Why we built it this way](#why-we-built-it-this-way)

## What it does

| | |
|---|---|
| **Channels** | Add an Instagram account, connect it through Upload-Post's secure link, import the last 30 days of posts with covers and analytics, remove it again with a typed confirmation. |
| **Create** | Upload an MP4/MOV in the dashboard, pick a cover from any frame (or upload one), write the caption and hashtags with a live 2,200-character counter. |
| **Publish** | Save as draft, save as ready, publish now, or schedule in the channel's timezone. Scheduled reels go live even if your laptop is off. |
| **Manage** | Edit captions (synced to the provider for scheduled reels), reschedule, cancel a schedule, delete. Every destructive action has a confirmation dialog. |
| **Calendar** | Month view of scheduled and published reels. Hover a day and press **+** to schedule a reel on that date. |
| **Analytics** | Per-reel views, likes, comments, reach, saves and shares. Per-account followers, reach and views. Synced from the provider into your JSON files. |
| **Claude Code** | `.mcp.json` registers 16 MCP tools, so Claude can make a reel, register it, schedule it, sync it or clean up, all from chat. |
| **Docs** | A full guide built into the dashboard (`/docs`) with diagrams, the API reference and an FAQ. |

## Screenshots

> Screenshots use demo channels. The repo itself ships the real `@ihatereading.in` reels 34–38 in `content/`.

| Dashboard | New reel: upload, cover from a frame, publish or schedule |
|---|---|
| ![Dashboard](docs/images/dashboard-dark.png) | ![New reel](docs/images/new-reel.png) |

| Calendar: **+** on any day schedules a reel then | Channel page: connect, import, analytics |
|---|---|
| ![Calendar](docs/images/calendar.png) | ![Channel](docs/images/channel-page.png) |

| Scheduled reel: reschedule or cancel | Delete confirmation (explains Instagram's limits) |
|---|---|
| ![Post sheet](docs/images/post-sheet.png) | ![Delete](docs/images/delete-confirm.png) |

| Add channel: details → connect → import | Remove channel: options + type to confirm |
|---|---|
| ![Add channel](docs/images/add-channel.png) | ![Remove channel](docs/images/remove-channel.png) |

| In-app docs | Light theme | Phones |
|---|---|---|
| ![Docs](docs/images/docs-page.png) | ![Light](docs/images/new-reel-light.png) | ![Mobile](docs/images/mobile.png) |

## Quickstart

Requirements: **Node.js 20.12+** (22 recommended).

```bash
git clone https://github.com/shreyvijayvargiya/reeldesk.git
cd reeldesk
npm run setup              # installs the server and the dashboard (web/)
cp .env.example .env       # then paste your UPLOAD_POST_API_KEY
npm run dev                # API on :8787, dashboard on :5173
```

Open **http://localhost:5173** and then:

1. **Add a channel:** press **+** next to *Channels* in the sidebar.
2. **Connect Instagram:** press *Connect Instagram* and log in on the page that opens.
3. **Import the last 30 days** so the dashboard isn't empty.
4. **Create a reel:** go to **New reel**, then upload, pick a cover, write the caption, and publish or schedule.

The repo ships with the `@ihatereading.in` channel and 5 ready reels so you can try it straight away. Replace `content/` with your own channels whenever you like.

## Get your posting API key (Upload-Post)

ReelDesk publishes through [Upload-Post](https://upload-post.com). Their free tier is enough to try the whole flow.

1. Sign up at **https://app.upload-post.com** and create an **API key**.
2. Put it in `.env` in the repo root: `UPLOAD_POST_API_KEY=...`
3. Restart `npm run dev`. The sidebar should show *upload-post · API key set*.
4. You don't have to create profiles by hand. **Add channel → Connect Instagram** creates the Upload-Post profile, saves its username as the channel's `providerUser`, and opens the connect link (valid for 48 hours).

Already have profiles? See them under **Settings → Provider profiles**. Upload-Post's `user` must be the profile **username**. ReelDesk also matches display names and Instagram handles, so a channel set to `ihatereading.in` resolves to the right profile.

## Using the dashboard

| Page | What's there |
|---|---|
| **Dashboard** | Ready-to-post queue, up next, top reels by views, pipeline per channel |
| **New reel** | Video upload with preview and checks (9:16, ≥3s, ≤15min), cover from frame or image, caption, hashtags, draft / ready / publish / schedule, upload progress, plus a copyable Claude Code prompt |
| **Posts** | Kanban board by status and a filterable grid; click any reel for its panel |
| **Calendar** | Month grid on desktop and an agenda on phones; **+** schedules a reel on that day |
| **Channel** | Profile header, connect/reconnect, import last 30 days, account analytics, reels grid, remove channel |
| **Settings** | API key status, provider capabilities, provider profiles, MCP config |
| **Docs** | The full guide for new users |

The UI is built for real use: collapsible sidebar (`⌘B`), an icon rail on tablets, a slide-over sidebar on phones, a channel switcher dropdown, `⌘K` search, light, dark and system themes, Sonner toasts and Framer Motion animations.

## What you can change, and when

| Action | Draft / Ready | Scheduled | Published (live) |
|---|---|---|---|
| Edit caption & hashtags | ✅ | ✅ (also updated at Upload-Post) | ❌ edit in the Instagram app |
| Reschedule | — | ✅ | — |
| Cancel | — | ✅ back to Ready | — |
| Delete | ✅ deletes folder | ✅ cancels, then deletes | ❌ on Instagram · ✅ in ReelDesk |

**Why can't live reels be deleted or edited?** Upload-Post connects Instagram with *Instagram Login*, and Meta only allows deleting published media through *Facebook Login*. ReelDesk says so in the confirmation dialog, links to the reel, and only removes it locally once you tick that you understand.

## Claude Code & MCP

`.mcp.json` in the repo root registers the `reeldesk` MCP server (stdio). Open Claude Code in this folder, run `/mcp` and approve it. To use it from any folder instead:

```bash
claude mcp add reeldesk -- npx tsx /absolute/path/to/reeldesk/mcp/server.ts
```

| Tool | Input | What it does |
|---|---|---|
| `list_channels` | none | Channels from `channels.json` |
| `list_posts` | `channel?, status?` | Posts, newest first |
| `add_post` | `channel, caption, hashtags, slug?` or `video_path?, cover_path?, status?` | Register files already in `content/`, or copy a video in from anywhere on disk |
| `update_post` | `channel, slug, caption?, hashtags?, title?, status?` | Edit; pushed to the provider when scheduled |
| `reschedule_post` | `channel, slug, scheduledAt` | Move a scheduled reel |
| `publish_post` | `channel, slug` | Post now (Claude asks you first) |
| `schedule_post` | `channel, slug, scheduledAt` | Schedule in the channel timezone |
| `cancel_schedule` | `channel, slug` | Cancel at the provider; back to ready |
| `delete_post` | `channel, slug, local_only?` | Delete; cancels a scheduled reel first; live reels need `local_only` |
| `sync_post` | `channel, slug` | Status, Instagram URL, analytics |
| `sync_channel` | `channel` | Sync every scheduled/published reel |
| `channel_analytics` | `channel` | Followers, reach, views, likes… |
| `add_channel` | `handle, timezone?, client?, color?` | New channel |
| `connect_channel` | `channel` | Instagram connect link |
| `import_recent_posts` | `channel, days?` | Pull the last N days from Instagram |
| `remove_channel` | `channel, delete_files?, cancel_scheduled?, delete_profile?` | Remove (Claude asks you first) |

Prompts that work:

```text
Add ~/Movies/hyperframes.mp4 to ihatereading with this caption: … and schedule it for Friday 7pm
Move tomorrow's reel to Sunday 6pm
Cancel the scheduled reel about context-mode
Sync ihatereading and tell me which reel got the most views this month
Add a channel @newclient (Europe/London, client: New Client) and give me the connect link
```

`CLAUDE.md` holds the rules Claude follows: video specs, caption style, drafts for client channels, and never publishing, cancelling or deleting without a clear yes.

### What one chat turns into

```mermaid
sequenceDiagram
    actor You
    participant CC as Claude Code
    participant MCP as ReelDesk MCP
    participant FS as content/
    participant UP as Upload-Post
    You->>CC: Add ~/Movies/reel.mp4, schedule 7pm tomorrow
    CC->>MCP: add_post(channel, caption, video_path)
    MCP->>FS: copy video + cover, write post.json (ready)
    CC->>You: Here's the caption. Schedule for 7pm IST?
    You->>CC: yes
    CC->>MCP: schedule_post(channel, slug, "…T19:00:00")
    MCP->>UP: video + cover + caption + scheduled_date + timezone
    UP-->>MCP: job_id
    MCP->>FS: status: scheduled
```

## Architecture

```mermaid
flowchart LR
    A["Dashboard :5173"] -- "upload · publish · schedule" --> E["Hono API :8787"]
    B["Claude Code"] -- "MCP tools" --> D["MCP server<br/>mcp/server.ts"]
    E --> S["server/lib/actions.ts<br/>one set of rules"]
    D --> S
    S --> C[("content/&lt;channel&gt;/&lt;slug&gt;/<br/>video.mp4 · banner.jpg · post.json")]
    S --> G["Upload-Post API"]
    G --> H["Instagram"]
    G -- "status · analytics · media" --> S
```

| Piece | File | Job |
|---|---|---|
| Store | `server/lib/store.ts` | The only code that touches `content/`. Swap it for a database later. |
| Actions | `server/lib/actions.ts` | Every operation and its rules. REST and MCP both call these, so they always behave the same. |
| Provider | `server/providers/upload-post.ts` | Publish, schedule, cancel, edit schedule, status, post + account analytics, media import, connect link, profile delete |
| Provider interface | `server/providers/types.ts` | `PublishProvider`; optional capabilities are hidden in the UI when missing |
| API | `server/index.ts` | Hono REST API + media streaming; serves `web/dist` in production |
| MCP | `mcp/server.ts` | 16 tools over stdio |
| Dashboard | `web/` | Vite 8, React 19, TanStack Router + Query, shadcn/ui on Radix, Tailwind v4, Hugeicons, Framer Motion, Sonner, Mermaid (docs only) |

### Post lifecycle

```mermaid
stateDiagram-v2
    [*] --> draft: upload (client channel)
    [*] --> ready: upload
    draft --> ready: approve
    ready --> scheduled: schedule
    ready --> published: publish now
    ready --> failed: provider rejected
    failed --> ready: fix and retry
    scheduled --> ready: cancel
    scheduled --> published: provider posts it (sync)
    published --> [*]
```

## Folders & post.json

```
content/
  channels.json
  ihatereading/
    34-hyperframes-ai-agent-video-editor/
      video.mp4      # 9:16, H.264 + AAC
      banner.jpg     # cover (JPEG)
      post.json      # caption, hashtags, status, schedule, stats, meta
```

```json
{
  "id": "ihatereading/34-hyperframes-ai-agent-video-editor",
  "title": "HyperFrames: your AI agent can now edit videos",
  "caption": "HyperFrames (comment keyword: VIDEO)\nThis video was made with HTML…",
  "hashtags": ["opensource", "aiagents", "claudecode"],
  "video": "video.mp4",
  "banner": "banner.jpg",
  "status": "scheduled",
  "scheduledAt": "2026-12-16T19:00:00",
  "providerRef": "job_123",
  "providerRefKind": "job",
  "postUrl": "https://www.instagram.com/reel/…",
  "stats": { "views": 48210, "likes": 3120, "comments": 214 },
  "meta": { "series": "Builders Drop", "comment_keyword": "VIDEO" },
  "createdAt": "2026-12-14T09:01:00Z"
}
```

`channels.json` entries: `id`, `handle`, `providerUser` (Upload-Post profile username), `timezone`, plus optional `client` (reels start as drafts), `color`, `url`, `connectedAt` and `stats`.

## REST API

Base URL `http://localhost:8787`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Status, provider, API key set, provider capabilities |
| `GET` | `/api/provider/profiles` | Profiles on your Upload-Post key |
| `GET` · `POST` | `/api/channels` | List · add `{ handle, timezone, client?, color?, providerUser? }` |
| `PATCH` · `DELETE` | `/api/channels/:id` | Edit · remove (`?cancelScheduled=true&deleteFiles=false&deleteProfile=false`) |
| `POST` | `/api/channels/:id/connect` | Create/find the profile and return `{ url }` to connect Instagram |
| `POST` | `/api/channels/:id/import?days=30` | Import recent Instagram posts with covers + analytics |
| `GET` | `/api/channels/:id/analytics` | Account analytics (also saved to `channels.json`) |
| `POST` | `/api/channels/:id/sync` | Sync every scheduled/published post |
| `GET` | `/api/posts?channel=` | All posts |
| `POST` | `/api/posts` | **Multipart upload**: `video`, `cover`, `channel`, `caption`, `hashtags`, `title`, `action` (`draft`/`ready`/`publish`/`schedule`), `scheduledAt` |
| `PATCH` | `/api/posts/:channel/:slug` | Caption, hashtags, title, draft↔ready, or `{ scheduledAt }` to reschedule |
| `POST` | `/api/posts/:channel/:slug/publish` | Publish now, or `{ scheduledAt }` to schedule |
| `POST` | `/api/posts/:channel/:slug/cancel` | Cancel a scheduled post |
| `POST` | `/api/posts/:channel/:slug/sync` | Refresh status, URL and analytics |
| `DELETE` | `/api/posts/:channel/:slug` | Delete (`?localOnly=true` for live reels) |
| `GET` | `/media/:channel/:slug/:file` | Stream a video or cover from disk |

```bash
# upload and schedule in one call
curl -X POST localhost:8787/api/posts \
  -F channel=ihatereading -F caption='Hook line' -F hashtags='ai,dev' \
  -F action=schedule -F scheduledAt=2026-12-20T19:00:00 \
  -F video=@reel.mp4 -F cover=@cover.jpg
```

## Environment variables

`.env` sits next to `package.json`. The API server and the MCP server both load it.

| Variable | Default | What it does |
|---|---|---|
| `UPLOAD_POST_API_KEY` | none | Required to publish, connect, sync and import |
| `PUBLISH_PROVIDER` | `upload-post` | Which adapter in `server/providers/` to use |
| `PORT` | `8787` | API port (the Vite dev server proxies `/api` and `/media` to it) |
| `CONTENT_DIR` | `content` | Where reels live, relative to the repo root |

## Scripts, production & tests

| Command | What it does |
|---|---|
| `npm run setup` | Install server + dashboard dependencies |
| `npm run dev` | API (`tsx watch`) + dashboard together |
| `npm run mcp` | Start the MCP server by hand (Claude Code normally does this) |
| `npm run build` then `npm start` | Serve the built dashboard and the API on one port (`:8787`) |
| `npm run typecheck` | `tsc` for server and dashboard |
| `npm run test:e2e` | 25 end-to-end checks across MCP + REST against a mock Upload-Post |

The end-to-end suite runs against a mock of every Upload-Post endpoint ReelDesk uses. It covers:

- **Registering reels:** from files already in `content/`, or copied in from a path on disk.
- **Upload form:** the exact multipart fields sent to Upload-Post.
- **Profile names:** a display name resolves to the right profile username.
- **Scheduling:** schedule, reschedule, caption edits synced to the provider, cancel, and blocked double posts.
- **Sync:** scheduled → published, with the Instagram URL and analytics.
- **Deleting:** live reels are locked; scheduled reels are cancelled before they're deleted.
- **Channels:** add, connect, analytics, import with de-duplication, remove.
- **Uploads:** the multipart upload endpoint.
- **Safety:** path traversal is refused.

It doesn't post to a real Instagram account, so do one real post with your own key.

There's **no auth**, so run ReelDesk on your machine or a private server, not the open internet.

## Limits & roadmap

- Live Instagram reels can't be deleted or have their captions edited through Upload-Post (Instagram Login). Do that in the app.
- Instagram allows 100 API-published posts per account per 24 hours, and reels must be at least 3 seconds.
- One editor at a time per `post.json`. Use Git LFS (or a synced drive) for MP4s.

**Roadmap:** multi-platform posts (TikTok, YouTube Shorts) · Meta Graph adapter (Facebook Login can delete media) · scheduled background sync · hosted mode with a database and auth.

## Why we built it this way

We make the ihatereading reels with Claude Code. Making them was solved; the posting, scheduling and tracking afterwards wasn't. So we built it on three choices:

- **No database:** a reel is already a folder of files. You can open it in Finder, commit it, sync it, or zip it for a client.
- **No auth:** it runs on your machine. The data model is ready for a hosted version later.
- **One rules layer (`actions.ts`):** the dashboard and Claude Code always do exactly the same thing.

The full build story is on **[ihatereading.in](https://ihatereading.in/blog)**.

Built by [Shrey](https://ihatereading.in) · [Karyam](https://karyam.xyz). MIT licensed. PRs welcome, especially new provider adapters.
