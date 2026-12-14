// A fake Upload-Post API. Records every request so tests can inspect it.
import http from "node:http";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const THUMB = readFileSync(resolve(import.meta.dirname, "fixtures/banner.jpg"));

export function startMockProvider() {
  const calls = [];
  let url = "";
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks);
    const u = new URL(req.url, "http://mock");
    const path = u.pathname;
    let fields = {};
    if ((req.headers["content-type"] ?? "").startsWith("multipart/")) {
      const form = await new Request("http://mock", { method: "POST", headers: req.headers, body: raw }).formData();
      for (const [k, v] of form) fields[k] = typeof v === "string" ? v : { file: v.name, size: v.size };
    } else if (raw.length) {
      try {
        fields = JSON.parse(raw.toString());
      } catch {}
    }
    calls.push({ method: req.method, path, query: Object.fromEntries(u.searchParams), auth: req.headers.authorization, fields });
    const json = (status, body) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const now = Date.now();

    if (path === "/thumb.jpg") return res.end(THUMB);
    if (path === "/uploadposts/users" && req.method === "GET")
      return json(200, { success: true, profiles: [{ username: "test_profile", display_name: "test", social_accounts: { instagram: { username: "test_ig" } } }] });
    if (path === "/uploadposts/users" && req.method === "POST") return json(201, { success: true, profile: { username: fields.username } });
    if (path === "/uploadposts/users" && req.method === "DELETE") return json(200, { success: true });
    if (path === "/uploadposts/users/generate-jwt") return json(200, { success: true, access_url: "https://app.upload-post.com/connect?token=abc", duration: "48h" });
    if (path === "/upload") return json(fields.scheduled_date ? 202 : 200, fields.scheduled_date ? { success: true, job_id: "job_test" } : { success: true, request_id: "req_test" });
    if (path.startsWith("/uploadposts/schedule/") && req.method === "DELETE") return json(200, { success: true, credits_refunded: 1 });
    if (path.startsWith("/uploadposts/schedule/") && req.method === "PATCH") return json(200, { success: true });
    if (path === "/uploadposts/status")
      return json(200, { success: true, status: "completed", results: [{ platform: "instagram", success: true, post_url: "https://instagram.com/reel/abc", platform_post_id: "1789" }] });
    if (path.startsWith("/uploadposts/post-analytics"))
      return json(200, { success: true, platforms: { instagram: { post_metrics: { views: 1200, likes: 90, comments: 7, reach: 1000 } } } });
    if (path.startsWith("/analytics/")) return json(200, { instagram: { followers: 5400, reach: 22000, views: 81000, likes: 3100, comments: 240 } });
    if (path === "/uploadposts/media")
      return json(200, {
        success: true,
        media: [
          { id: "m_recent", caption: "Recent reel hook\nbody #ai #dev", media_type: "VIDEO", thumbnail_url: `${url}/thumb.jpg`, permalink: "https://instagram.com/reel/m_recent", timestamp: new Date(now - 3 * 864e5).toISOString() },
          { id: "m_old", caption: "Old reel", media_type: "VIDEO", timestamp: new Date(now - 90 * 864e5).toISOString() },
        ],
        pagination: { limit: 50, next_cursor: null, has_more: false },
      });
    json(404, { success: false, error: `mock: no route ${req.method} ${path}` });
  });
  return new Promise((done) =>
    server.listen(0, () => {
      url = `http://localhost:${server.address().port}`;
      done({ url, calls, close: () => server.close() });
    }),
  );
}
