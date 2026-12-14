// End-to-end: MCP tools + REST API against a mock posting provider and a temp content folder.
// Run: npm run test:e2e
import { spawn } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { startMockProvider } from "./mock-provider.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const TMP = "tests/.tmp-content";
const PORT = "8799";
const FIX = (f) => resolve(ROOT, "tests/fixtures", f);
let passed = 0;
const ok = (name) => {
  passed++;
  console.log(`  ✓ ${name}`);
};
const future = (h) => new Date(Date.now() + h * 3600e3).toISOString().slice(0, 19);

await rm(resolve(ROOT, TMP), { recursive: true, force: true });
await mkdir(resolve(ROOT, TMP, "testchan", "2026-12-20-hello"), { recursive: true });
await writeFile(resolve(ROOT, TMP, "channels.json"), JSON.stringify([{ id: "testchan", handle: "@test", providerUser: "test", timezone: "Asia/Kolkata" }]));
await cp(FIX("video.mp4"), resolve(ROOT, TMP, "testchan/2026-12-20-hello/video.mp4"));
await cp(FIX("banner.jpg"), resolve(ROOT, TMP, "testchan/2026-12-20-hello/banner.jpg"));

const mock = await startMockProvider();
const env = { ...process.env, CONTENT_DIR: TMP, UPLOAD_POST_API_KEY: "test-key", UPLOAD_POST_BASE: mock.url, PORT };
const last = (path, method) => [...mock.calls].reverse().find((c) => c.path.startsWith(path) && (!method || c.method === method));

// ------------------------------------------------------------------ MCP
console.log("MCP");
const client = new Client({ name: "e2e", version: "0" });
await client.connect(new StdioClientTransport({ command: "npx", args: ["tsx", "mcp/server.ts"], cwd: ROOT, env }));
const call = async (name, args = {}) => {
  const r = await client.callTool({ name, arguments: args });
  return { isError: Boolean(r.isError), text: r.content[0].text, data: r.isError ? null : JSON.parse(r.content[0].text) };
};

const tools = (await client.listTools()).tools.map((t) => t.name).sort();
assert.deepEqual(tools, [
  "add_channel", "add_post", "cancel_schedule", "channel_analytics", "connect_channel", "delete_post", "import_recent_posts",
  "list_channels", "list_posts", "publish_post", "remove_channel", "reschedule_post", "schedule_post", "sync_channel", "sync_post", "update_post",
]);
ok(`exposes ${tools.length} tools`);

assert.equal((await call("add_post", { channel: "testchan", slug: "2026-12-20-nope", caption: "x" })).isError, true);
ok("add_post refuses a folder without video.mp4");

assert.equal((await call("add_post", { channel: "testchan", slug: "2026-12-20-hello", caption: "Hello reel", hashtags: ["ai", "dev"] })).data.status, "ready");
ok("add_post registers files already in content/");

const copied = await call("add_post", { channel: "testchan", caption: "Copied from disk", video_path: FIX("video.mp4"), cover_path: FIX("banner.jpg") });
assert.equal(copied.data.video, "video.mp4");
assert.ok(existsSync(resolve(ROOT, TMP, "testchan", copied.data.slug, "banner.jpg")));
ok("add_post copies video_path / cover_path into a new folder");

assert.equal((await call("schedule_post", { channel: "testchan", slug: "2026-12-20-hello", scheduledAt: "2020-01-01T10:00:00" })).isError, true);
ok("schedule_post refuses a past date");

const when = future(48);
const sched = await call("schedule_post", { channel: "testchan", slug: "2026-12-20-hello", scheduledAt: when });
assert.equal(sched.data.status, "scheduled");
assert.equal(sched.data.providerRef, "job_test");
assert.equal(sched.data.providerRefKind, "job");
const up = last("/upload").fields;
assert.equal(last("/upload").auth, "Apikey test-key");
assert.equal(up["platform[]"], "instagram");
assert.equal(up.media_type, "REELS");
assert.equal(up.user, "test_profile");
assert.equal(up.timezone, "Asia/Kolkata");
assert.match(up.instagram_description, /Hello reel\s+#ai #dev/);
assert.equal(up.video.file, "video.mp4");
assert.equal(up.cover_image.file, "banner.jpg");
ok("schedule_post sends the right form (profile resolved from display name)");

assert.equal((await call("publish_post", { channel: "testchan", slug: "2026-12-20-hello" })).isError, true);
ok("double publish is blocked");

const edited = await call("update_post", { channel: "testchan", slug: "2026-12-20-hello", caption: "New hook" });
assert.equal(edited.data.caption, "New hook");
assert.match(last("/uploadposts/schedule/job_test", "PATCH").fields.caption, /New hook\s+#ai #dev/);
ok("update_post on a scheduled post PATCHes the provider");

const later = future(72);
await call("reschedule_post", { channel: "testchan", slug: "2026-12-20-hello", scheduledAt: later });
assert.equal(last("/uploadposts/schedule/job_test", "PATCH").fields.scheduled_date, later);
ok("reschedule_post moves the provider job");

const cancelled = await call("cancel_schedule", { channel: "testchan", slug: "2026-12-20-hello" });
assert.equal(cancelled.data.status, "ready");
assert.ok(last("/uploadposts/schedule/job_test", "DELETE"));
ok("cancel_schedule cancels at the provider and returns to ready");

const sched2 = await call("schedule_post", { channel: "testchan", slug: "2026-12-20-hello", scheduledAt: when });
const synced = await call("sync_post", { channel: "testchan", slug: "2026-12-20-hello" });
assert.equal(synced.data.post.status, "published");
assert.equal(synced.data.post.postUrl, "https://instagram.com/reel/abc");
assert.equal(synced.data.post.stats.views, 1200);
assert.equal(sched2.data.status, "scheduled");
ok("sync_post: scheduled → published with URL and analytics");

assert.equal((await call("update_post", { channel: "testchan", slug: "2026-12-20-hello", caption: "nope" })).isError, true);
ok("published captions are locked");

const delLive = await call("delete_post", { channel: "testchan", slug: "2026-12-20-hello" });
assert.equal(delLive.isError, true);
assert.match(delLive.text, /Instagram app/);
const delLocal = await call("delete_post", { channel: "testchan", slug: "2026-12-20-hello", local_only: true });
assert.equal(delLocal.data.removedFromInstagram, false);
assert.ok(!existsSync(resolve(ROOT, TMP, "testchan/2026-12-20-hello")));
ok("delete_post on a live reel needs local_only and explains Instagram");

const ch = await call("add_channel", { handle: "@new.brand", timezone: "Europe/London", client: "New Brand" });
assert.equal(ch.data.id, "new-brand");
const conn = await call("connect_channel", { channel: "new-brand" });
assert.match(conn.data.url, /connect\?token=/);
assert.equal(last("/uploadposts/users", "POST").fields.username, "new_brand");
ok("add_channel + connect_channel create the profile and return a link");

const stats = await call("channel_analytics", { channel: "testchan" });
assert.equal(stats.data.followers, 5400);
ok("channel_analytics returns and saves account stats");

const imp = await call("import_recent_posts", { channel: "testchan", days: 30 });
assert.equal(imp.data.found, 1);
assert.equal(imp.data.imported.length, 1);
const impPost = JSON.parse(await readFile(resolve(ROOT, TMP, imp.data.imported[0], "post.json"), "utf8"));
assert.equal(impPost.source, "imported");
assert.deepEqual(impPost.hashtags, ["ai", "dev"]);
assert.equal(impPost.banner, "banner.jpg");
assert.equal((await call("import_recent_posts", { channel: "testchan" })).data.imported.length, 0);
ok("import_recent_posts pulls last 30 days once, with cover and hashtags");

const rm1 = await call("remove_channel", { channel: "new-brand", delete_files: true, delete_profile: true });
assert.equal(rm1.data.profileDeleted, true);
assert.ok(last("/uploadposts/users", "DELETE"));
ok("remove_channel deletes channel, files and provider profile");
await client.close();

// ------------------------------------------------------------------ REST
console.log("REST");
const api = spawn("npx", ["tsx", "server/index.ts"], { cwd: ROOT, env, stdio: "ignore" });
const base = `http://localhost:${PORT}`;
for (let i = 0; i < 60; i++) {
  try {
    await fetch(`${base}/api/health`);
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 250));
  }
}
const j = (r) => r.json();
try {
  const health = await j(await fetch(`${base}/api/health`));
  assert.equal(health.apiKeyConfigured, true);
  assert.equal(health.capabilities.deletePublished, false);
  ok("GET /api/health reports provider capabilities");

  assert.equal((await j(await fetch(`${base}/api/provider/profiles`)))[0].username, "test_profile");
  ok("GET /api/provider/profiles");

  const form = new FormData();
  form.set("channel", "testchan");
  form.set("caption", "Uploaded from the dashboard");
  form.set("hashtags", "#one, two");
  form.set("action", "schedule");
  form.set("scheduledAt", future(24));
  form.set("video", new Blob([await readFile(FIX("video.mp4"))], { type: "video/mp4" }), "clip.mp4");
  form.set("cover", new Blob([await readFile(FIX("banner.jpg"))], { type: "image/jpeg" }), "cover.jpg");
  const created = await fetch(`${base}/api/posts`, { method: "POST", body: form });
  const cp1 = await j(created);
  assert.equal(created.status, 201);
  assert.equal(cp1.status, "scheduled");
  assert.deepEqual(cp1.hashtags, ["one", "two"]);
  ok("POST /api/posts (multipart) uploads and schedules in one call");

  const bad = new FormData();
  bad.set("channel", "testchan");
  bad.set("caption", "x");
  assert.equal((await fetch(`${base}/api/posts`, { method: "POST", body: bad })).status, 400);
  ok("POST /api/posts without a video is rejected");

  const delSched = await j(await fetch(`${base}/api/posts/${cp1.id}`, { method: "DELETE" }));
  assert.match(delSched.note, /cancelled/);
  ok("DELETE on a scheduled post cancels it first");

  assert.equal((await fetch(`${base}/api/posts/testchan/..%2F..%2Fetc`, { method: "DELETE" })).status >= 400, true);
  ok("path traversal is refused");

  const media = await fetch(`${base}/media/${copied.data.id}/video.mp4`);
  assert.equal(media.status, 200);
  ok("GET /media streams the video");

  const bc = await j(await fetch(`${base}/api/channels`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ handle: "rest.brand" }) }));
  assert.equal(bc.handle, "@rest.brand");
  const del = await j(await fetch(`${base}/api/channels/${bc.id}?deleteFiles=true`, { method: "DELETE" }));
  assert.equal(del.removed, bc.id);
  ok("POST + DELETE /api/channels");
} finally {
  api.kill();
  mock.close();
  await rm(resolve(ROOT, TMP), { recursive: true, force: true });
}
console.log(`\nAll ${passed} checks passed.`);
process.exit(0);
