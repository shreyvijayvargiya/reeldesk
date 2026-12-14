# ReelDesk — instructions for Claude Code

ReelDesk is a local Instagram CRM. Reels live as folders in `content/`, the
dashboard (`npm run dev`) shows them, and the `reeldesk` MCP server (`.mcp.json`)
lets you do everything the dashboard can.

## Making a reel

1. Pick the channel from `content/channels.json` (or `list_channels`). Ask if unclear.
2. Render the video with the user's video setup: 9:16, 1080x1920, H.264 + AAC, at least 3s.
3. Cover: a 1080x1920 **JPEG**.
4. Caption: hook in the first line, short lines, a question for comments. Max 2,200
   characters *including* hashtags. Hashtags go in `hashtags` (no `#`), not the caption.
5. Register it with `add_post`:
   - files anywhere on disk → pass `video_path` (and `cover_path`), or
   - files already saved as `content/<channel>/<slug>/video.mp4` + `banner.jpg` → pass `slug`.
   Use `status: "draft"` for client channels (channels with a `client` field).
6. Show the user the caption and cover path.

## Publishing and managing

- Never call `publish_post`, `schedule_post`, `cancel_schedule`, `delete_post` or
  `remove_channel` without a clear yes from the user. Deletes can't be undone.
- `scheduledAt` is local time in the channel's timezone, e.g. `2026-12-20T19:00:00`.
- Scheduled posts: `update_post` (caption) and `reschedule_post` also update the provider;
  `cancel_schedule` returns the post to ready.
- Published posts: captions can't be edited and the reel can't be deleted from Instagram
  through the API. Tell the user to do it in the Instagram app; `delete_post` with
  `local_only: true` then removes it from ReelDesk.
- `sync_post` / `sync_channel` turn scheduled posts into published ones and fetch analytics.
- New account: `add_channel` → `connect_channel` (give the user the link) →
  after they connect, `import_recent_posts` (last 30 days) and `channel_analytics`.

## Code map

- `server/lib/store.ts` — the only code that reads/writes `content/`
- `server/lib/actions.ts` — every operation and its rules, shared by REST and MCP
- `server/providers/` — `PublishProvider` interface + the Upload-Post adapter
- `server/index.ts` — Hono REST API on :8787 (+ serves `web/dist` in production)
- `mcp/server.ts` — 16 MCP tools over stdio
- `web/` — Vite + React dashboard (TanStack Router/Query, shadcn/ui, Hugeicons, Framer Motion, Sonner)

Run `npm run typecheck` and `npm run test:e2e` after changing server code.
