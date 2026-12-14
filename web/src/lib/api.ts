import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Channel, ChannelStats, Health, Post, PostStatus, ProviderProfile } from "./types";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { "content-type": "application/json" }, ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

export const mediaUrl = (p: Post, file?: string) => (file ? `/media/${p.channel}/${p.slug}/${file}` : undefined);
export const coverUrl = (p: Post) => mediaUrl(p, p.banner) ?? p.remote?.thumbnailUrl;

// ------------------------------------------------------------------ queries
export function useHealth() {
  return useQuery({ queryKey: ["health"], queryFn: () => request<Health>("/api/health"), refetchInterval: 15000 });
}
export function useChannels() {
  return useQuery({ queryKey: ["channels"], queryFn: () => request<Channel[]>("/api/channels") });
}
/** Polls every 4s so reels Claude Code just added appear without a refresh. */
export function usePosts() {
  return useQuery({ queryKey: ["posts"], queryFn: () => request<Post[]>("/api/posts"), refetchInterval: 4000 });
}
export function useProfiles(enabled = true) {
  return useQuery({ queryKey: ["profiles"], queryFn: () => request<ProviderProfile[]>("/api/provider/profiles"), enabled, retry: false });
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["posts"] });
    qc.invalidateQueries({ queryKey: ["channels"] });
  };
}
const fail = (title: string) => (e: Error) => toast.error(title, { description: e.message });

// ------------------------------------------------------------------ posts
export type EditPatch = Partial<{ caption: string; hashtags: string[]; title: string; status: PostStatus; scheduledAt: string }>;

export function useEditPost() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ post, patch }: { post: Post; patch: EditPatch }) =>
      request<Post>(`/api/posts/${post.channel}/${post.slug}`, { method: "PATCH", body: JSON.stringify(patch) }),
    onSuccess: (post, { patch }) => {
      toast.success(patch.scheduledAt ? "Rescheduled" : "Saved", {
        description: post.status === "scheduled" ? "Updated at the posting provider too." : "post.json updated on disk.",
      });
      invalidate();
    },
    onError: fail("Could not save"),
  });
}

export function usePublish() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ post, scheduledAt }: { post: Post; scheduledAt?: string }) =>
      request<Post>(`/api/posts/${post.channel}/${post.slug}/publish`, { method: "POST", body: JSON.stringify({ scheduledAt }) }),
    onSuccess: (post) => {
      if (post.status === "scheduled") toast.success("Reel scheduled", { description: `Goes live ${post.scheduledAt?.replace("T", " at ").slice(0, 19)}.` });
      else toast.success("Sent to Instagram", { description: "The provider is processing the upload. Sync in a minute to get the link." });
      invalidate();
    },
    onError: (e: Error) => {
      toast.error("Publishing failed", { description: e.message });
      invalidate();
    },
  });
}

export function useCancelSchedule() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (post: Post) => request<Post>(`/api/posts/${post.channel}/${post.slug}/cancel`, { method: "POST" }),
    onSuccess: () => {
      toast.success("Schedule cancelled", { description: "The reel is back to Ready and won't go live." });
      invalidate();
    },
    onError: fail("Could not cancel"),
  });
}

export function useSyncPost() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (post: Post) => request<{ post: Post; notes: string[] }>(`/api/posts/${post.channel}/${post.slug}/sync`, { method: "POST" }),
    onSuccess: ({ post, notes }) => {
      if (notes.length) toast.warning("Synced with warnings", { description: notes.join(" · ") });
      else toast.success("Synced", { description: `Status: ${post.status}${post.stats?.views !== undefined ? ` · ${post.stats.views} views` : ""}` });
      invalidate();
    },
    onError: fail("Sync failed"),
  });
}

export function useDeletePost() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ post, localOnly }: { post: Post; localOnly?: boolean }) =>
      request<{ deleted: string; note?: string }>(`/api/posts/${post.channel}/${post.slug}${localOnly ? "?localOnly=true" : ""}`, { method: "DELETE" }),
    onSuccess: (r) => {
      toast.success("Reel deleted", { description: r.note ?? "Removed from disk." });
      invalidate();
    },
    onError: fail("Could not delete"),
  });
}

/** Multipart upload with progress (fetch can't report upload progress). */
export function uploadReel(form: FormData, onProgress: (pct: number) => void): Promise<Post> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/posts");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let data: unknown = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300) resolve(data as Post);
      else if (xhr.status === 502 && (data as Post).id) resolve(data as Post); // saved, but provider failed
      else reject(new Error((data as { error?: string }).error ?? `Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Network error while uploading"));
    xhr.send(form);
  });
}

// ------------------------------------------------------------------ channels
export function useAddChannel() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: { handle: string; timezone: string; client?: string; color?: string; providerUser?: string }) =>
      request<Channel>("/api/channels", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (c) => {
      toast.success(`${c.handle} added`, { description: "Next: connect the Instagram account." });
      invalidate();
    },
    onError: fail("Could not add channel"),
  });
}

export function useRemoveChannel() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, deleteFiles, cancelScheduled, deleteProfile }: { id: string; deleteFiles: boolean; cancelScheduled: boolean; deleteProfile: boolean }) =>
      request<{ removed: string; cancelled: string[] }>(
        `/api/channels/${id}?deleteFiles=${deleteFiles}&cancelScheduled=${cancelScheduled}&deleteProfile=${deleteProfile}`,
        { method: "DELETE" },
      ),
    onSuccess: (r) => {
      toast.success("Channel removed", { description: r.cancelled.length ? `${r.cancelled.length} scheduled reel(s) cancelled.` : undefined });
      invalidate();
    },
    onError: fail("Could not remove channel"),
  });
}

export function useConnectChannel() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) =>
      request<{ url: string; providerUser: string }>(`/api/channels/${id}/connect`, { method: "POST", body: JSON.stringify({ redirectUrl: window.location.href }) }),
    onSuccess: (r) => {
      invalidate();
      const w = window.open(r.url, "_blank", "noopener");
      toast.success("Connect link ready", {
        description: w ? "Finish linking Instagram in the new tab, then import your recent reels." : "Popup blocked. Use the link in the channel page.",
      });
    },
    onError: fail("Could not create connect link"),
  });
}

export function useImportRecent() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, days = 30 }: { id: string; days?: number }) => request<{ found: number; imported: string[] }>(`/api/channels/${id}/import?days=${days}`, { method: "POST" }),
    onSuccess: (r) => {
      toast.success(`Imported ${r.imported.length} post(s)`, { description: `${r.found} found on Instagram in that window; duplicates are skipped.` });
      invalidate();
    },
    onError: fail("Import failed"),
  });
}

export function useChannelAnalytics() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (id: string) => {
      const stats = await request<ChannelStats>(`/api/channels/${id}/analytics`);
      await request(`/api/channels/${id}/sync`, { method: "POST" }).catch(() => undefined);
      return stats;
    },
    onSuccess: () => {
      toast.success("Analytics refreshed");
      invalidate();
    },
    onError: fail("Analytics failed"),
  });
}
