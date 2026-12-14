// Every operation lives here, so the REST API and the MCP server behave the same.
import {
  copyIntoPost,
  deletePostFiles,
  getChannel,
  getPost,
  listChannels,
  listPosts,
  removeChannel as removeChannelFromStore,
  savePost,
  slugify,
  uniqueSlug,
  updateChannel,
  updatePost,
  upsertChannel,
  writePostFile,
} from "./store.js";
import { getProvider } from "../providers/index.js";
import { fullCaption } from "../providers/types.js";
import type { Post, PostStatus } from "./types.js";

export class ActionError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const isFuture = (iso: string) => {
  const t = new Date(iso).getTime();
  return Number.isFinite(t) && t > Date.now();
};

export const cleanTags = (tags: string[] | string | undefined) =>
  (Array.isArray(tags) ? tags : (tags ?? "").split(/[,\s]+/))
    .map((t) => t.trim().replace(/^#/, ""))
    .filter(Boolean);

// ------------------------------------------------------------------ publish
export async function publishPost(channel: string, slug: string, scheduledAt?: string) {
  const post = await getPost(channel, slug);
  if (post.status === "published" || post.status === "scheduled") {
    throw new ActionError(`${post.id} is already ${post.status}`);
  }
  if (post.status === "draft") throw new ActionError(`${post.id} is a draft. Approve it (mark ready) first.`);
  if (scheduledAt && !isFuture(scheduledAt)) throw new ActionError("scheduledAt must be in the future");
  const result = await getProvider().publish(post, await getChannel(channel), { scheduledAt });
  if (!result.ok) return updatePost(channel, slug, { status: "failed", error: result.error });
  return updatePost(channel, slug, {
    status: result.scheduled ? "scheduled" : "published",
    scheduledAt,
    publishedAt: result.scheduled ? undefined : new Date().toISOString(),
    providerRef: result.providerRef,
    providerRefKind: result.providerRefKind,
    error: undefined,
  });
}

// ------------------------------------------------------------------ create
export interface CreateInput {
  channel: string;
  slug?: string;
  title?: string;
  caption: string;
  hashtags?: string[] | string;
  video: { data?: Uint8Array; path?: string; name?: string };
  cover?: { data?: Uint8Array; path?: string; name?: string };
  action?: "draft" | "ready" | "publish" | "schedule";
  scheduledAt?: string;
  meta?: Record<string, unknown>;
}

export async function createPost(input: CreateInput) {
  const channel = await getChannel(input.channel);
  if (!input.caption?.trim()) throw new ActionError("Caption is required");
  const action = input.action ?? (channel.client ? "draft" : "ready");
  if (action === "schedule" && (!input.scheduledAt || !isFuture(input.scheduledAt))) {
    throw new ActionError("Pick a schedule time in the future");
  }
  const date = (input.scheduledAt ?? new Date().toISOString()).slice(0, 10);
  const base = input.slug ? slugify(input.slug, 80) : `${date}-${slugify(input.title || input.caption.split("\n")[0])}`;
  const slug = uniqueSlug(channel.id, base);

  if (input.video.data) await writePostFile(channel.id, slug, "video.mp4", input.video.data);
  else if (input.video.path) await copyIntoPost(channel.id, slug, "video.mp4", input.video.path);
  else throw new ActionError("A video file is required");

  let banner: string | undefined;
  if (input.cover?.data) {
    await writePostFile(channel.id, slug, "banner.jpg", input.cover.data);
    banner = "banner.jpg";
  } else if (input.cover?.path) {
    await copyIntoPost(channel.id, slug, "banner.jpg", input.cover.path);
    banner = "banner.jpg";
  }

  await savePost({
    id: `${channel.id}/${slug}`,
    channel: channel.id,
    slug,
    title: input.title?.trim() || undefined,
    caption: input.caption.trim(),
    hashtags: cleanTags(input.hashtags),
    video: "video.mp4",
    banner,
    status: action === "draft" ? "draft" : "ready",
    source: "local",
    meta: input.meta,
    createdAt: new Date().toISOString(),
  });

  if (action === "publish") return publishPost(channel.id, slug);
  if (action === "schedule") return publishPost(channel.id, slug, input.scheduledAt);
  return getPost(channel.id, slug);
}

// ------------------------------------------------------------------ edit
export async function editPost(
  channel: string,
  slug: string,
  patch: { caption?: string; hashtags?: string[] | string; title?: string; status?: PostStatus; scheduledAt?: string },
) {
  const post = await getPost(channel, slug);
  const ch = await getChannel(channel);
  const provider = getProvider();
  const next: Partial<Post> = {};
  if (patch.caption !== undefined) next.caption = patch.caption;
  if (patch.hashtags !== undefined) next.hashtags = cleanTags(patch.hashtags);
  if (patch.title !== undefined) next.title = patch.title || undefined;
  const captionChanged = next.caption !== undefined || next.hashtags !== undefined;
  const full = fullCaption({ caption: next.caption ?? post.caption, hashtags: next.hashtags ?? post.hashtags });
  if (full.length > 2200) throw new ActionError("Instagram captions are limited to 2,200 characters (including hashtags)");

  if (patch.status !== undefined) {
    if (!["draft", "ready"].includes(patch.status)) throw new ActionError("status can only be set to draft or ready by hand");
    if (post.status === "scheduled" || post.status === "published") throw new ActionError(`A ${post.status} post can't go back to ${patch.status}. Cancel the schedule first.`);
    next.status = patch.status;
  }

  if (post.status === "published" && captionChanged) {
    if (!provider.canEditPublished) {
      throw new ActionError("Instagram doesn't allow editing a published caption through the posting API. Edit it in the Instagram app.", 409);
    }
  }

  if (post.status === "scheduled" && (captionChanged || patch.scheduledAt)) {
    if (patch.scheduledAt && !isFuture(patch.scheduledAt)) throw new ActionError("scheduledAt must be in the future");
    if (!provider.updateScheduled) throw new ActionError(`${provider.name} can't edit scheduled posts. Cancel and schedule again.`);
    const r = await provider.updateScheduled(post, ch, { caption: captionChanged ? full : undefined, scheduledAt: patch.scheduledAt });
    if (!r.ok) throw new ActionError(`Provider rejected the change: ${r.error}`, 502);
    if (patch.scheduledAt) next.scheduledAt = patch.scheduledAt;
  } else if (patch.scheduledAt) {
    throw new ActionError("Only scheduled posts can be rescheduled. Use publish/schedule for this post.");
  }

  return updatePost(channel, slug, next);
}

// ------------------------------------------------------------------ cancel / delete
export async function cancelSchedule(channel: string, slug: string) {
  const post = await getPost(channel, slug);
  if (post.status !== "scheduled") throw new ActionError(`${post.id} is not scheduled`);
  const provider = getProvider();
  if (provider.cancelScheduled) {
    const r = await provider.cancelScheduled(post, await getChannel(channel));
    if (!r.ok) throw new ActionError(`Could not cancel at ${provider.name}: ${r.error}`, 502);
  }
  return updatePost(channel, slug, { status: "ready", scheduledAt: undefined, providerRef: undefined, providerRefKind: undefined });
}

/**
 * Deletes a post. Scheduled → cancelled at the provider first.
 * Published → the provider can't remove it from Instagram, so `localOnly` must be true.
 */
export async function deletePost(channel: string, slug: string, opts: { localOnly?: boolean } = {}) {
  const post = await getPost(channel, slug);
  const provider = getProvider();
  let removedFromInstagram = false;
  let note: string | undefined;

  if (post.status === "scheduled") {
    await cancelSchedule(channel, slug);
    note = "Scheduled post cancelled at the provider; it will not go live.";
  } else if (post.status === "published") {
    if (provider.canDeletePublished) {
      removedFromInstagram = true;
    } else if (!opts.localOnly) {
      throw new ActionError(
        "This reel is live on Instagram and the posting API can't delete it there. Delete it in the Instagram app, then remove it here with localOnly: true.",
        409,
      );
    } else {
      note = post.postUrl ? `Still live on Instagram: ${post.postUrl}` : "Still live on Instagram. Delete it in the Instagram app.";
    }
  }
  await deletePostFiles(channel, slug);
  return { deleted: post.id, removedFromInstagram, note };
}

// ------------------------------------------------------------------ sync
export async function syncPost(channel: string, slug: string) {
  const post = await getPost(channel, slug);
  const ch = await getChannel(channel);
  const provider = getProvider();
  const patch: Partial<Post> = {};
  const notes: string[] = [];

  if (provider.status && post.providerRef && (post.status === "scheduled" || post.status === "published")) {
    const s = await provider.status(post, ch);
    if (s.error && s.status !== "failed") notes.push(`status: ${s.error}`);
    if (s.status === "published" && post.status !== "published") {
      patch.status = "published";
      patch.publishedAt = new Date().toISOString();
    }
    if (s.status === "failed") {
      patch.status = "failed";
      patch.error = s.error;
    }
    if (s.postUrl) patch.postUrl = s.postUrl;
    if (s.platformPostId) patch.platformPostId = s.platformPostId;
  }

  const isLive = (patch.status ?? post.status) === "published";
  if (provider.postStats && isLive) {
    try {
      const stats = await provider.postStats({ ...post, ...patch }, ch);
      if (stats) patch.stats = stats;
    } catch (e) {
      notes.push(`analytics: ${(e as Error).message}`);
    }
  }
  const updated = Object.keys(patch).length ? await updatePost(channel, slug, patch) : post;
  return { post: updated, notes };
}

export async function syncChannel(channelId: string) {
  const posts = (await listPosts(channelId)).filter((p) => p.status === "scheduled" || p.status === "published");
  const results = [];
  for (const p of posts) results.push(await syncPost(p.channel, p.slug).catch((e) => ({ post: p, notes: [(e as Error).message] })));
  return results;
}

// ------------------------------------------------------------------ channels
export async function addChannel(input: { id?: string; handle: string; timezone?: string; client?: string; color?: string; providerUser?: string }) {
  const handle = input.handle.trim().startsWith("@") ? input.handle.trim() : `@${input.handle.trim()}`;
  const id = slugify(input.id || handle.replace(/^@/, ""), 40);
  if ((await listChannels()).some((c) => c.id === id)) throw new ActionError(`A channel called "${id}" already exists`);
  return upsertChannel({
    id,
    handle,
    providerUser: input.providerUser?.trim() || handle.replace(/^@/, ""),
    timezone: input.timezone || "UTC",
    client: input.client?.trim() || undefined,
    color: input.color || undefined,
    url: `https://www.instagram.com/${handle.replace(/^@/, "")}/`,
  });
}

export async function removeChannel(id: string, opts: { deleteFiles?: boolean; cancelScheduled?: boolean; deleteProfile?: boolean } = {}) {
  const ch = await getChannel(id);
  const provider = getProvider();
  const cancelled: string[] = [];
  if (opts.cancelScheduled !== false) {
    for (const p of (await listPosts(id)).filter((x) => x.status === "scheduled")) {
      await cancelSchedule(p.channel, p.slug);
      cancelled.push(p.id);
    }
  }
  if (opts.deleteProfile && provider.deleteProfile) {
    const r = await provider.deleteProfile(ch);
    if (!r.ok) throw new ActionError(`Could not delete the provider profile: ${r.error}`, 502);
  }
  await removeChannelFromStore(id, { deleteFiles: opts.deleteFiles });
  return { removed: id, cancelled, filesDeleted: Boolean(opts.deleteFiles), profileDeleted: Boolean(opts.deleteProfile) };
}

export async function connectChannel(id: string, redirectUrl?: string) {
  const ch = await getChannel(id);
  const provider = getProvider();
  if (!provider.connectUrl) throw new ActionError(`${provider.name} doesn't support account linking`);
  const { url, providerUser } = await provider.connectUrl(ch, redirectUrl);
  await updateChannel(id, { providerUser, connectedAt: new Date().toISOString() });
  return { url, providerUser };
}

export async function channelAnalytics(id: string) {
  const ch = await getChannel(id);
  const provider = getProvider();
  if (!provider.channelStats) throw new ActionError(`${provider.name} doesn't provide account analytics`);
  const stats = await provider.channelStats(ch);
  await updateChannel(id, { stats });
  return stats;
}

/** Pull the last `days` of Instagram posts into content/ as published, imported posts. */
export async function importRecent(id: string, days = 30) {
  const ch = await getChannel(id);
  const provider = getProvider();
  if (!provider.recentMedia) throw new ActionError(`${provider.name} can't list Instagram media`);
  const media = await provider.recentMedia(ch, days);
  const existing = new Set((await listPosts(id)).map((p) => p.platformPostId).filter(Boolean));
  const imported: string[] = [];
  for (const m of media) {
    if (existing.has(m.id)) continue;
    const date = (m.timestamp ?? new Date().toISOString()).slice(0, 10);
    const firstLine = m.caption.split("\n")[0] || `instagram-${m.id}`;
    const slug = uniqueSlug(id, `${date}-${slugify(firstLine, 40)}`);
    const tags = Array.from(m.caption.matchAll(/#([\p{L}\p{N}_]+)/gu)).map((x) => x[1]);
    const caption = m.caption.replace(/(\s*#[\p{L}\p{N}_]+)+\s*$/u, "").trim();
    let banner: string | undefined;
    const thumb = m.thumbnailUrl ?? (m.mediaType === "IMAGE" ? m.mediaUrl : undefined);
    if (thumb) {
      try {
        const res = await fetch(thumb);
        if (res.ok) {
          await writePostFile(id, slug, "banner.jpg", new Uint8Array(await res.arrayBuffer()));
          banner = "banner.jpg";
        }
      } catch {
        /* cover is optional */
      }
    }
    await savePost({
      id: `${id}/${slug}`,
      channel: id,
      slug,
      caption,
      hashtags: tags,
      banner,
      status: "published",
      source: "imported",
      publishedAt: m.timestamp,
      postUrl: m.permalink,
      platformPostId: m.id,
      remote: { mediaUrl: m.mediaUrl, thumbnailUrl: m.thumbnailUrl, mediaType: m.mediaType },
      createdAt: new Date().toISOString(),
    });
    imported.push(`${id}/${slug}`);
  }
  // fetch analytics for what we imported (best effort, provider rate limits apply)
  for (const pid of imported.slice(0, 30)) {
    const [c, s] = pid.split("/");
    await syncPost(c, s).catch(() => {});
  }
  return { found: media.length, imported };
}

