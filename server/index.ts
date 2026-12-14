import { ROOT } from "./env.js";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { CONTENT_DIR, listChannels, listPosts, getPost, getChannel, updateChannel } from "./lib/store.js";
import {
  ActionError,
  addChannel,
  cancelSchedule,
  channelAnalytics,
  connectChannel,
  createPost,
  deletePost,
  editPost,
  importRecent,
  publishPost,
  removeChannel,
  syncChannel,
  syncPost,
} from "./lib/actions.js";
import { getProvider } from "./providers/index.js";
import { listProfiles } from "./providers/upload-post.js";

const PORT = Number(process.env.PORT ?? 8787);
const app = new Hono();

app.use("/api/*", cors({ origin: (o) => o ?? "*" }));
app.onError((err, c) => {
  const status = err instanceof ActionError ? err.status : /Unknown channel|ENOENT/.test(err.message) ? 404 : 500;
  const message = /ENOENT/.test(err.message) ? "Not found" : err.message;
  return c.json({ error: message }, status as 400);
});

const P = (c: Context) => [c.req.param("channel")!, c.req.param("slug")!] as const;

// ---- health --------------------------------------------------------------
app.get("/api/health", (c) => {
  let provider = process.env.PUBLISH_PROVIDER ?? "upload-post";
  let capabilities = {};
  try {
    const p = getProvider();
    provider = p.name;
    capabilities = {
      cancelScheduled: Boolean(p.cancelScheduled),
      updateScheduled: Boolean(p.updateScheduled),
      deletePublished: p.canDeletePublished,
      editPublished: p.canEditPublished,
      analytics: Boolean(p.postStats && p.channelStats),
      importMedia: Boolean(p.recentMedia),
      connect: Boolean(p.connectUrl),
    };
  } catch {}
  return c.json({
    ok: true,
    provider,
    capabilities,
    apiKeyConfigured: Boolean(process.env.UPLOAD_POST_API_KEY),
    contentDir: relative(ROOT, CONTENT_DIR) || ".",
    version: "0.2.0",
  });
});

// ---- provider profiles ---------------------------------------------------
app.get("/api/provider/profiles", async (c) => {
  const profiles = await listProfiles(true).catch((e: Error) => {
    throw new ActionError(e.message, 502);
  });
  return c.json(
    profiles.map((p) => {
      const ig = p.social_accounts?.instagram;
      return { username: p.username, displayName: p.display_name ?? null, instagram: ig && typeof ig === "object" ? (ig.username ?? ig.handle ?? null) : null };
    }),
  );
});

// ---- channels ------------------------------------------------------------
app.get("/api/channels", async (c) => c.json(await listChannels()));
app.post("/api/channels", async (c) => c.json(await addChannel(await c.req.json()), 201));
app.patch("/api/channels/:id", async (c) => {
  const { handle, timezone, client, color, providerUser } = await c.req.json<Record<string, string | undefined>>();
  await getChannel(c.req.param("id"));
  const patch = Object.fromEntries(Object.entries({ handle, timezone, client, color, providerUser }).filter(([, v]) => v !== undefined));
  return c.json(await updateChannel(c.req.param("id"), patch));
});
app.delete("/api/channels/:id", async (c) => {
  const q = c.req.query();
  return c.json(
    await removeChannel(c.req.param("id"), {
      deleteFiles: q.deleteFiles === "true",
      cancelScheduled: q.cancelScheduled !== "false",
      deleteProfile: q.deleteProfile === "true",
    }),
  );
});
app.post("/api/channels/:id/connect", async (c) => {
  const body = await c.req.json<{ redirectUrl?: string }>().catch(() => ({ redirectUrl: undefined }));
  return c.json(await connectChannel(c.req.param("id"), body.redirectUrl));
});
app.post("/api/channels/:id/import", async (c) => c.json(await importRecent(c.req.param("id"), Number(c.req.query("days") ?? 30))));
app.get("/api/channels/:id/analytics", async (c) => c.json(await channelAnalytics(c.req.param("id"))));
app.post("/api/channels/:id/sync", async (c) => c.json(await syncChannel(c.req.param("id"))));

// ---- posts ---------------------------------------------------------------
app.get("/api/posts", async (c) => c.json(await listPosts(c.req.query("channel"))));
app.get("/api/posts/:channel/:slug", async (c) => c.json(await getPost(...P(c))));

/** Multipart upload from the dashboard: video (file), cover (file), channel, caption, hashtags, title, action, scheduledAt */
app.post("/api/posts", async (c) => {
  const body = await c.req.parseBody();
  const video = body.video;
  const cover = body.cover;
  if (!(video instanceof File)) throw new ActionError("Attach a video file (field: video)");
  if (!/^video\/(mp4|quicktime)$/.test(video.type) && !/\.(mp4|mov)$/i.test(video.name)) throw new ActionError("Video must be an MP4 or MOV file");
  const str = (k: string) => (typeof body[k] === "string" ? (body[k] as string) : undefined);
  const post = await createPost({
    channel: str("channel") ?? "",
    title: str("title"),
    slug: str("slug"),
    caption: str("caption") ?? "",
    hashtags: str("hashtags"),
    action: (str("action") as "draft" | "ready" | "publish" | "schedule") ?? "ready",
    scheduledAt: str("scheduledAt") || undefined,
    video: { data: new Uint8Array(await video.arrayBuffer()), name: video.name },
    cover: cover instanceof File ? { data: new Uint8Array(await cover.arrayBuffer()), name: cover.name } : undefined,
  });
  return c.json(post, post.status === "failed" ? 502 : 201);
});

app.patch("/api/posts/:channel/:slug", async (c) => c.json(await editPost(...P(c), await c.req.json())));

app.post("/api/posts/:channel/:slug/publish", async (c) => {
  const body = await c.req.json<{ scheduledAt?: string }>().catch(() => ({ scheduledAt: undefined }));
  const post = await publishPost(...P(c), body.scheduledAt);
  return c.json(post, post.status === "failed" ? 502 : 200);
});
app.post("/api/posts/:channel/:slug/cancel", async (c) => c.json(await cancelSchedule(...P(c))));
app.post("/api/posts/:channel/:slug/sync", async (c) => c.json(await syncPost(...P(c))));
app.delete("/api/posts/:channel/:slug", async (c) => c.json(await deletePost(...P(c), { localOnly: c.req.query("localOnly") === "true" })));

// ---- media straight from disk: /media/<channel>/<slug>/video.mp4 -------
app.use(
  "/media/*",
  serveStatic({ root: relative(process.cwd(), CONTENT_DIR) || ".", rewriteRequestPath: (p) => p.replace(/^\/media/, "") }),
);

// ---- production: serve the built dashboard from web/dist ---------------
const dist = join(ROOT, "web", "dist");
if (existsSync(dist)) {
  const distRel = relative(process.cwd(), dist) || ".";
  app.use("/*", serveStatic({ root: distRel }));
  app.get("*", async (c) => c.html(await readFile(join(dist, "index.html"), "utf8")));
}

serve({ fetch: app.fetch, port: PORT });
console.log(`ReelDesk API  → http://localhost:${PORT}`);
if (existsSync(dist)) console.log(`Dashboard     → http://localhost:${PORT}`);
