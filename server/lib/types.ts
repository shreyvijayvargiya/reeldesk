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
  id: string;            // folder name, e.g. "ihatereading"
  handle: string;        // "@ihatereading"
  client?: string;       // for agencies
  providerUser: string;  // profile username at the posting provider
  timezone: string;      // "Asia/Kolkata"
  color?: string;        // optional accent for the dashboard, e.g. "#ffd21f"
  url?: string;          // public profile URL
  connectedAt?: string;  // when the account was linked through the provider
  stats?: ChannelStats;  // last synced account analytics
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
  id: string;            // "<channel>/<slug>"
  channel: string;
  slug: string;
  title?: string;
  caption: string;
  hashtags: string[];
  video?: string;        // file name inside the post folder (missing for imported posts)
  banner?: string;
  status: PostStatus;
  source?: "local" | "imported"; // imported = pulled from Instagram on connect
  scheduledAt?: string;  // ISO-8601, in the channel timezone
  publishedAt?: string;  // ISO-8601
  providerRef?: string;  // request_id (publish now) or job_id (scheduled)
  providerRefKind?: "request" | "job";
  postUrl?: string;      // permalink on Instagram
  platformPostId?: string;
  remote?: { mediaUrl?: string; thumbnailUrl?: string; mediaType?: string };
  meta?: Record<string, unknown>; // anything else you want to keep (series, source link, comment keyword…)
  error?: string;
  stats?: PostStats;
  createdAt: string;
}
