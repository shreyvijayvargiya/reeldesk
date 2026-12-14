// Upload-Post adapter — https://docs.upload-post.com
// Every call uses `Authorization: Apikey <UPLOAD_POST_API_KEY>` and the profile
// *username* as `user`.
import { openAsBlob } from "node:fs";
import { join } from "node:path";
import { postDir } from "../lib/store.js";
import type { Channel, ChannelStats, PostStats, PostStatus } from "../lib/types.js";
import { fullCaption, type PublishProvider, type RemoteMedia } from "./types.js";

const BASE = () => process.env.UPLOAD_POST_BASE ?? "https://api.upload-post.com/api";
const auth = () => ({ Authorization: `Apikey ${process.env.UPLOAD_POST_API_KEY ?? ""}` });

async function call<T = Record<string, unknown>>(path: string, init: RequestInit = {}): Promise<{ ok: boolean; status: number; data: T }> {
  const headers: Record<string, string> = { ...auth(), ...(init.headers as Record<string, string>) };
  if (init.body && typeof init.body === "string") headers["content-type"] = "application/json";
  const res = await fetch(`${BASE()}${path}`, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok && (data as { success?: boolean }).success !== false, status: res.status, data };
}

const errorOf = (r: { status: number; data: unknown }) => {
  const d = r.data as { message?: string; error?: string };
  return String(d.message ?? d.error ?? `Upload-Post returned HTTP ${r.status}`);
};

// ---------------------------------------------------------------- profiles
export interface UploadPostProfile {
  username: string;
  display_name?: string | null;
  social_accounts?: Record<string, { username?: string; handle?: string; display_name?: string } | string | null>;
}

let cache: { at: number; profiles: UploadPostProfile[] } | null = null;

export async function listProfiles(force = false): Promise<UploadPostProfile[]> {
  if (!force && cache && Date.now() - cache.at < 60_000) return cache.profiles;
  const r = await call<{ profiles?: UploadPostProfile[] }>("/uploadposts/users");
  if (!r.ok) throw new Error(errorOf(r));
  cache = { at: Date.now(), profiles: r.data.profiles ?? [] };
  return cache.profiles;
}

const norm = (s?: string | null) => (s ?? "").trim().replace(/^@/, "").toLowerCase();

function findProfile(profiles: UploadPostProfile[], channel: Channel) {
  const exact = profiles.find((p) => p.username === channel.providerUser);
  if (exact) return exact;
  const wanted = [norm(channel.providerUser), norm(channel.handle)];
  return profiles.find((p) => {
    const ig = p.social_accounts?.instagram;
    const igNames = ig && typeof ig === "object" ? [ig.username, ig.handle, ig.display_name] : [];
    return [p.username, p.display_name, ...igNames].some((n) => n && wanted.includes(norm(n)));
  });
}

/** `user` must be the profile username; display names and IG handles are matched too. */
export async function resolveProfileUsername(channel: Channel): Promise<{ username?: string; error?: string }> {
  let profiles: UploadPostProfile[];
  try {
    profiles = await listProfiles();
  } catch {
    return { username: channel.providerUser };
  }
  const p = findProfile(profiles, channel);
  if (p) return { username: p.username };
  const names = profiles.map((x) => `"${x.username}"${x.display_name ? ` (${x.display_name})` : ""}`).join(", ") || "none";
  return {
    error: `No Upload-Post profile matches "${channel.providerUser}" for channel "${channel.id}". Profiles on this API key: ${names}. Use Connect Instagram on the channel page, or put one of those usernames in content/channels.json → providerUser.`,
  };
}

const PROFILE_NAME = /[^a-zA-Z0-9_@-]/g;

// ---------------------------------------------------------------- helpers
const num = (...vals: unknown[]) => {
  for (const v of vals) {
    const n = typeof v === "string" ? Number(v) : v;
    if (typeof n === "number" && Number.isFinite(n)) return n;
  }
  return undefined;
};

function metricsToStats(m: Record<string, unknown> = {}): PostStats {
  return {
    views: num(m.views, m.plays, m.video_views, m.ig_reels_aggregated_all_plays_count, m.impressions),
    likes: num(m.likes, m.like_count),
    comments: num(m.comments, m.comments_count),
    reach: num(m.reach),
    saves: num(m.saved, m.saves),
    shares: num(m.shares),
    updatedAt: new Date().toISOString(),
  };
}

const mapStatus = (s?: string): PostStatus | undefined =>
  s === "completed" ? "published" : s === "failed" ? "failed" : s ? "scheduled" : undefined;

// ---------------------------------------------------------------- provider
export const uploadPost: PublishProvider = {
  name: "upload-post",
  canDeletePublished: false, // Upload-Post connects IG with Instagram Login; Meta only allows deletes via Facebook Login
  canEditPublished: false,

  async publish(post, channel, opts) {
    if (!process.env.UPLOAD_POST_API_KEY) return { ok: false, error: "UPLOAD_POST_API_KEY is missing in .env" };
    if (!post.video) return { ok: false, error: "This post has no video file to upload." };
    const resolved = await resolveProfileUsername(channel);
    if (!resolved.username) return { ok: false, error: resolved.error };

    const dir = postDir(post.channel, post.slug);
    const form = new FormData();
    form.append("user", resolved.username);
    form.append("platform[]", "instagram");
    form.append("media_type", "REELS");
    form.append("instagram_description", fullCaption(post));
    form.append("external_id", post.id);
    form.append("video", await openAsBlob(join(dir, post.video)), post.video);
    if (post.banner) form.append("cover_image", await openAsBlob(join(dir, post.banner)), post.banner);
    if (opts?.scheduledAt) {
      form.append("scheduled_date", opts.scheduledAt);
      form.append("timezone", channel.timezone);
    } else {
      form.append("async_upload", "true");
    }

    const r = await call<Record<string, unknown>>("/upload", { method: "POST", body: form });
    if (!r.ok) {
      const message = errorOf(r);
      const hint = /user(name)?|profile/i.test(message) ? ` Use "Connect Instagram" on the ${channel.handle} channel page to link the right profile.` : "";
      return { ok: false, error: message + hint };
    }
    const job = r.data.job_id as string | undefined;
    return {
      ok: true,
      scheduled: Boolean(opts?.scheduledAt),
      providerRef: String(job ?? r.data.request_id ?? ""),
      providerRefKind: job ? "job" : "request",
    };
  },

  async cancelScheduled(post) {
    if (!post.providerRef) return { ok: true };
    const r = await call(`/uploadposts/schedule/${encodeURIComponent(post.providerRef)}`, { method: "DELETE" });
    if (r.status === 404) return { ok: true }; // already gone at the provider
    return r.ok ? { ok: true } : { ok: false, error: errorOf(r) };
  },

  async updateScheduled(post, channel, patch) {
    if (!post.providerRef) return { ok: false, error: "No scheduled job id on this post." };
    const body: Record<string, unknown> = {};
    if (patch.caption !== undefined) body.caption = patch.caption;
    if (patch.scheduledAt) {
      body.scheduled_date = patch.scheduledAt;
      body.timezone = channel.timezone;
    }
    const r = await call(`/uploadposts/schedule/${encodeURIComponent(post.providerRef)}`, { method: "PATCH", body: JSON.stringify(body) });
    return r.ok ? { ok: true } : { ok: false, error: errorOf(r) };
  },

  async status(post) {
    if (!post.providerRef) return {};
    const key = post.providerRefKind === "job" ? "job_id" : "request_id";
    const r = await call<{ status?: string; results?: { platform?: string; post_url?: string; platform_post_id?: string; message?: string; success?: boolean }[] }>(
      `/uploadposts/status?${key}=${encodeURIComponent(post.providerRef)}`,
    );
    if (!r.ok) return { error: errorOf(r) };
    const ig = r.data.results?.find((x) => x.platform === "instagram") ?? r.data.results?.[0];
    return {
      status: mapStatus(r.data.status),
      postUrl: ig?.post_url,
      platformPostId: ig?.platform_post_id,
      error: r.data.status === "failed" ? (ig?.message ?? "Upload failed at the provider") : undefined,
    };
  },

  async postStats(post, channel) {
    if (post.providerRef && post.providerRefKind !== "job" && !post.platformPostId) {
      const r = await call<{ platforms?: Record<string, { post_metrics?: Record<string, unknown> }> }>(
        `/uploadposts/post-analytics/${encodeURIComponent(post.providerRef)}?platform=instagram`,
      );
      if (r.ok) return metricsToStats(r.data.platforms?.instagram?.post_metrics);
    }
    if (post.platformPostId) {
      const user = (await resolveProfileUsername(channel)).username ?? channel.providerUser;
      const q = new URLSearchParams({ platform_post_id: post.platformPostId, platform: "instagram", user });
      const r = await call<{ platforms?: Record<string, { post_metrics?: Record<string, unknown> }> }>(`/uploadposts/post-analytics?${q}`);
      if (r.ok) return metricsToStats(r.data.platforms?.instagram?.post_metrics);
      throw new Error(errorOf(r));
    }
    return undefined;
  },

  async channelStats(channel) {
    const user = (await resolveProfileUsername(channel)).username ?? channel.providerUser;
    const r = await call<Record<string, unknown>>(`/analytics/${encodeURIComponent(user)}?platforms=instagram`);
    if (!r.ok) throw new Error(errorOf(r));
    const d = (r.data.instagram ?? (r.data.analytics as Record<string, unknown> | undefined)?.instagram ?? r.data) as Record<string, unknown>;
    return {
      followers: num(d.followers),
      reach: num(d.reach),
      views: num(d.views),
      impressions: num(d.impressions),
      profileViews: num(d.profileViews, d.profile_views),
      likes: num(d.likes),
      comments: num(d.comments),
      shares: num(d.shares),
      saves: num(d.saves),
      updatedAt: new Date().toISOString(),
    } satisfies ChannelStats;
  },

  async recentMedia(channel, days) {
    const user = (await resolveProfileUsername(channel)).username ?? channel.providerUser;
    const since = Date.now() - days * 864e5;
    const out: RemoteMedia[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 10; page++) {
      const q = new URLSearchParams({ platform: "instagram", user, limit: "50" });
      if (cursor) q.set("cursor", cursor);
      const r = await call<{ media?: { id: string; caption?: string; media_type?: string; media_url?: string | null; thumbnail_url?: string | null; permalink?: string | null; timestamp?: string | null }[]; pagination?: { next_cursor?: string | null; has_more?: boolean } }>(
        `/uploadposts/media?${q}`,
      );
      if (!r.ok) throw new Error(errorOf(r));
      let older = false;
      for (const m of r.data.media ?? []) {
        if (m.timestamp && new Date(m.timestamp).getTime() < since) {
          older = true;
          continue;
        }
        out.push({
          id: m.id,
          caption: m.caption ?? "",
          mediaType: m.media_type ?? "VIDEO",
          mediaUrl: m.media_url ?? undefined,
          thumbnailUrl: m.thumbnail_url ?? undefined,
          permalink: m.permalink ?? undefined,
          timestamp: m.timestamp ?? undefined,
        });
      }
      cursor = r.data.pagination?.next_cursor ?? undefined;
      if (older || !cursor || !r.data.pagination?.has_more) break;
    }
    return out;
  },

  async connectUrl(channel, redirectUrl) {
    const profiles = await listProfiles(true);
    let username = findProfile(profiles, channel)?.username;
    if (!username) {
      username = (channel.providerUser || channel.id).replace(PROFILE_NAME, "_").slice(0, 60);
      const created = await call("/uploadposts/users", { method: "POST", body: JSON.stringify({ username, display_name: channel.handle }) });
      if (!created.ok && created.status !== 409) throw new Error(errorOf(created));
      cache = null;
    }
    const body: Record<string, unknown> = { username, platforms: ["instagram"], connect_title: `Connect ${channel.handle}` };
    if (redirectUrl) body.redirect_url = redirectUrl;
    const r = await call<{ access_url?: string }>("/uploadposts/users/generate-jwt", { method: "POST", body: JSON.stringify(body) });
    if (!r.ok || !r.data.access_url) throw new Error(errorOf(r));
    return { url: r.data.access_url, providerUser: username };
  },

  async deleteProfile(channel) {
    // a channel we linked owns its providerUser; otherwise only delete a profile we can positively match
    const username = channel.connectedAt ? channel.providerUser : (await resolveProfileUsername(channel)).username;
    if (!username) return { ok: true };
    const r = await call("/uploadposts/users", { method: "DELETE", body: JSON.stringify({ username }) });
    cache = null;
    return r.ok || r.status === 404 ? { ok: true } : { ok: false, error: errorOf(r) };
  },
};
