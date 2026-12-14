import "../server/env.js";
import { existsSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { ROOT } from "../server/env.js";
import { getChannel, listChannels, listPosts, postDir, savePost } from "../server/lib/store.js";
import {
  addChannel,
  cancelSchedule,
  channelAnalytics,
  cleanTags,
  connectChannel,
  createPost,
  deletePost,
  editPost,
  importRecent,
  publishPost,
  removeChannel,
  syncChannel,
  syncPost,
} from "../server/lib/actions.js";

const server = new McpServer({ name: "reeldesk", version: "0.2.0" });
const text = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });
const abs = (p: string) => (isAbsolute(p) ? p : resolve(ROOT, p.replace(/^~(?=\/)/, process.env.HOME ?? "~")));
const slugArgs = { channel: z.string(), slug: z.string() };

// ---------------------------------------------------------------- read
server.registerTool("list_channels", { description: "List the Instagram channels this repo manages" }, async () => text(await listChannels()));

server.registerTool(
  "list_posts",
  {
    description: "List reels, newest first. Optional filters.",
    inputSchema: { channel: z.string().optional(), status: z.enum(["draft", "ready", "scheduled", "published", "failed"]).optional() },
  },
  async ({ channel, status }) => text((await listPosts(channel)).filter((p) => !status || p.status === status)),
);

// ---------------------------------------------------------------- create
server.registerTool(
  "add_post",
  {
    description:
      "Register a reel. Either save video.mp4 (+ banner.jpg) in content/<channel>/<slug>/ first, or pass video_path / cover_path to copy files from anywhere on disk. Use status draft for client channels.",
    inputSchema: {
      channel: z.string(),
      slug: z.string().regex(/^[a-z0-9][a-z0-9._-]*$/i).optional().describe("Defaults to YYYY-MM-DD-<caption words>"),
      title: z.string().optional(),
      caption: z.string().max(2200),
      hashtags: z.array(z.string()).default([]),
      video_path: z.string().optional().describe("Absolute path of an MP4/MOV to copy in"),
      cover_path: z.string().optional().describe("Absolute path of a JPEG cover to copy in"),
      status: z.enum(["draft", "ready"]).default("ready"),
    },
  },
  async ({ channel, slug, title, caption, hashtags, video_path, cover_path, status }) => {
    await getChannel(channel);
    if (video_path) {
      return text(await createPost({ channel, slug, title, caption, hashtags, action: status, video: { path: abs(video_path) }, cover: cover_path ? { path: abs(cover_path) } : undefined }));
    }
    if (!slug) throw new Error("Pass slug (for files already in content/) or video_path.");
    const dir = postDir(channel, slug);
    if (!existsSync(join(dir, "video.mp4"))) throw new Error(`Missing content/${channel}/${slug}/video.mp4. Save the file first or pass video_path.`);
    return text(
      await savePost({
        id: `${channel}/${slug}`,
        channel,
        slug,
        title,
        caption,
        hashtags: cleanTags(hashtags),
        video: "video.mp4",
        banner: existsSync(join(dir, "banner.jpg")) ? "banner.jpg" : undefined,
        status,
        source: "local",
        createdAt: new Date().toISOString(),
      }),
    );
  },
);

// ---------------------------------------------------------------- edit
server.registerTool(
  "update_post",
  {
    description:
      "Edit caption, hashtags or title, or move a post between draft and ready. On a scheduled post the change is also pushed to the posting provider. Published captions can't be edited through the API.",
    inputSchema: { ...slugArgs, caption: z.string().optional(), hashtags: z.array(z.string()).optional(), title: z.string().optional(), status: z.enum(["draft", "ready"]).optional() },
  },
  async ({ channel, slug, ...patch }) => text(await editPost(channel, slug, patch)),
);

server.registerTool(
  "reschedule_post",
  { description: "Move a scheduled post to a new time (channel timezone, e.g. 2026-12-20T19:00:00).", inputSchema: { ...slugArgs, scheduledAt: z.string() } },
  async ({ channel, slug, scheduledAt }) => text(await editPost(channel, slug, { scheduledAt })),
);

// ---------------------------------------------------------------- publish
server.registerTool(
  "publish_post",
  { description: "Publish a ready post to Instagram now. Only call after the user clearly confirms.", inputSchema: slugArgs },
  async ({ channel, slug }) => text(await publishPost(channel, slug)),
);

server.registerTool(
  "schedule_post",
  {
    description: "Schedule a ready post. scheduledAt is local time in the channel's timezone, e.g. 2026-12-15T19:00:00. Only call after the user confirms.",
    inputSchema: { ...slugArgs, scheduledAt: z.string() },
  },
  async ({ channel, slug, scheduledAt }) => text(await publishPost(channel, slug, scheduledAt)),
);

server.registerTool(
  "cancel_schedule",
  { description: "Cancel a scheduled post at the provider. The post goes back to ready. Ask the user first.", inputSchema: slugArgs },
  async ({ channel, slug }) => text(await cancelSchedule(channel, slug)),
);

// ---------------------------------------------------------------- delete
server.registerTool(
  "delete_post",
  {
    description:
      "Permanently delete a post folder. Scheduled posts are cancelled at the provider first. Published Instagram posts cannot be removed from Instagram through the API: the user must delete them in the app, then call with local_only=true. Always confirm with the user first; this can't be undone.",
    inputSchema: { ...slugArgs, local_only: z.boolean().default(false) },
  },
  async ({ channel, slug, local_only }) => text(await deletePost(channel, slug, { localOnly: local_only })),
);

// ---------------------------------------------------------------- sync & analytics
server.registerTool(
  "sync_post",
  { description: "Refresh a post's status (scheduled → published/failed), Instagram URL and analytics from the provider.", inputSchema: slugArgs },
  async ({ channel, slug }) => text(await syncPost(channel, slug)),
);

server.registerTool(
  "sync_channel",
  { description: "Refresh status and analytics for every scheduled/published post in a channel.", inputSchema: { channel: z.string() } },
  async ({ channel }) => text(await syncChannel(channel)),
);

server.registerTool(
  "channel_analytics",
  { description: "Fetch account analytics (followers, reach, views, likes...) for a channel and save them.", inputSchema: { channel: z.string() } },
  async ({ channel }) => text(await channelAnalytics(channel)),
);

// ---------------------------------------------------------------- channels
server.registerTool(
  "add_channel",
  {
    description: "Add an Instagram channel. Then call connect_channel to link the account.",
    inputSchema: {
      handle: z.string().describe("@handle"),
      id: z.string().optional(),
      timezone: z.string().default("UTC").describe("IANA timezone, e.g. Asia/Kolkata"),
      client: z.string().optional().describe("Client name for agency channels (their reels default to draft)"),
      color: z.string().optional(),
      providerUser: z.string().optional(),
    },
  },
  async (args) => text(await addChannel(args)),
);

server.registerTool(
  "connect_channel",
  { description: "Create/find the provider profile and return a link the user opens to connect their Instagram account (valid 48h).", inputSchema: { channel: z.string() } },
  async ({ channel }) => text(await connectChannel(channel)),
);

server.registerTool(
  "import_recent_posts",
  { description: "Import the channel's Instagram posts from the last N days (default 30) as published posts, with analytics.", inputSchema: { channel: z.string(), days: z.number().int().min(1).max(365).default(30) } },
  async ({ channel, days }) => text(await importRecent(channel, days)),
);

server.registerTool(
  "remove_channel",
  {
    description:
      "Remove a channel from ReelDesk. Cancels its scheduled posts by default. delete_files removes its folder; delete_profile deletes the provider profile. Irreversible: confirm with the user first.",
    inputSchema: { channel: z.string(), delete_files: z.boolean().default(false), cancel_scheduled: z.boolean().default(true), delete_profile: z.boolean().default(false) },
  },
  async ({ channel, delete_files, cancel_scheduled, delete_profile }) =>
    text(await removeChannel(channel, { deleteFiles: delete_files, cancelScheduled: cancel_scheduled, deleteProfile: delete_profile })),
);

await server.connect(new StdioServerTransport());
