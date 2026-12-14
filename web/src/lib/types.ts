// Mirrors server/lib/types.ts — keep the two in sync.
export type PostStatus = "draft" | "ready" | "scheduled" | "published" | "failed";

export interface ChannelStats {
  followers?: number;
  reach?: number;
  views?: number;
  impressions?: number;
  profileViews?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
  updatedAt?: string;
}

export interface Channel {
  id: string;
  handle: string;
  client?: string;
  providerUser: string;
  timezone: string;
  color?: string;
  url?: string;
  connectedAt?: string;
  stats?: ChannelStats;
}

export interface PostStats {
  views?: number;
  likes?: number;
  comments?: number;
  reach?: number;
  saves?: number;
  shares?: number;
  updatedAt?: string;
}

export interface Post {
  id: string;
  channel: string;
  slug: string;
  title?: string;
  caption: string;
  hashtags: string[];
  video?: string;
  banner?: string;
  status: PostStatus;
  source?: "local" | "imported";
  scheduledAt?: string;
  publishedAt?: string;
  providerRef?: string;
  providerRefKind?: "request" | "job";
  postUrl?: string;
  platformPostId?: string;
  remote?: { mediaUrl?: string; thumbnailUrl?: string; mediaType?: string };
  meta?: Record<string, unknown>;
  error?: string;
  stats?: PostStats;
  createdAt: string;
}

export interface Health {
  ok: boolean;
  provider: string;
  apiKeyConfigured: boolean;
  contentDir: string;
  version: string;
  capabilities: Partial<{
    cancelScheduled: boolean;
    updateScheduled: boolean;
    deletePublished: boolean;
    editPublished: boolean;
    analytics: boolean;
    importMedia: boolean;
    connect: boolean;
  }>;
}

export interface ProviderProfile {
  username: string;
  displayName: string | null;
  instagram: string | null;
}

export const STATUSES: PostStatus[] = ["draft", "ready", "scheduled", "published", "failed"];

export const fullCaption = (p: Pick<Post, "caption" | "hashtags">) =>
  [p.caption, p.hashtags.map((h) => `#${h.replace(/^#/, "")}`).join(" ")].filter(Boolean).join("\n\n");
