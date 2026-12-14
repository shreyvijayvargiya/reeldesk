import type { Channel, ChannelStats, Post, PostStats, PostStatus } from "../lib/types.js";

export interface PublishResult {
  ok: boolean;
  providerRef?: string;
  providerRefKind?: "request" | "job";
  scheduled?: boolean;
  error?: string;
}

export interface RemoteMedia {
  id: string;
  caption: string;
  mediaType: string; // VIDEO | IMAGE | CAROUSEL_ALBUM
  mediaUrl?: string;
  thumbnailUrl?: string;
  permalink?: string;
  timestamp?: string;
}

export interface StatusResult {
  status?: PostStatus;
  postUrl?: string;
  platformPostId?: string;
  error?: string;
}

/**
 * A posting provider. Only `publish` is required; everything else is optional
 * and the dashboard hides features a provider doesn't support.
 */
export interface PublishProvider {
  name: string;
  /** Can a *published* Instagram post be deleted through this provider? */
  canDeletePublished: boolean;
  /** Can a *published* Instagram caption be edited through this provider? */
  canEditPublished: boolean;
  publish(post: Post, channel: Channel, opts?: { scheduledAt?: string }): Promise<PublishResult>;
  cancelScheduled?(post: Post, channel: Channel): Promise<{ ok: boolean; error?: string }>;
  updateScheduled?(post: Post, channel: Channel, patch: { caption?: string; scheduledAt?: string }): Promise<{ ok: boolean; error?: string }>;
  status?(post: Post, channel: Channel): Promise<StatusResult>;
  postStats?(post: Post, channel: Channel): Promise<PostStats | undefined>;
  channelStats?(channel: Channel): Promise<ChannelStats>;
  recentMedia?(channel: Channel, days: number): Promise<RemoteMedia[]>;
  connectUrl?(channel: Channel, redirectUrl?: string): Promise<{ url: string; providerUser: string }>;
  deleteProfile?(channel: Channel): Promise<{ ok: boolean; error?: string }>;
}

/** Caption as it appears on Instagram: body + hashtags. */
export function fullCaption(post: Pick<Post, "caption" | "hashtags">) {
  return [post.caption, post.hashtags.map((h) => `#${h.replace(/^#/, "")}`).join(" ")].filter(Boolean).join("\n\n");
}
