import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useChannels, usePosts } from "@/lib/api";
import type { Channel, Post } from "@/lib/types";

interface ChannelCtx {
  channels: Channel[];
  /** "all" or a channel id — picked in the sidebar dropdown */
  selected: string;
  setSelected: (id: string) => void;
  current?: Channel;
  allPosts: Post[];
  /** posts filtered by the selected channel */
  posts: Post[];
  isLoading: boolean;
  isError: boolean;
}

const Ctx = createContext<ChannelCtx | null>(null);

export function ChannelProvider({ children }: { children: ReactNode }) {
  const channelsQ = useChannels();
  const postsQ = usePosts();
  const [selected, setSelected] = useState("all");

  const value = useMemo<ChannelCtx>(() => {
    const channels = channelsQ.data ?? [];
    channels.forEach((c, i) => colorMap.set(c.id, c.color ?? PALETTE[i % PALETTE.length]));
    const allPosts = postsQ.data ?? [];
    return {
      channels,
      selected,
      setSelected,
      current: channels.find((c) => c.id === selected),
      allPosts,
      posts: selected === "all" ? allPosts : allPosts.filter((p) => p.channel === selected),
      isLoading: channelsQ.isLoading || postsQ.isLoading,
      isError: channelsQ.isError || postsQ.isError,
    };
  }, [channelsQ.data, postsQ.data, selected, channelsQ.isLoading, postsQ.isLoading, channelsQ.isError, postsQ.isError]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useChannelContext() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useChannelContext must be used inside ChannelProvider");
  return ctx;
}

const PALETTE = ["#ffd21f", "#a78bfa", "#fb923c", "#4ade80", "#f472b6", "#38bdf8", "#7c9cff", "#a3e635"];
const colorMap = new Map<string, string>();

/** channels.json `color`, else a stable colour by position in channels.json */
export function channelColor(id: string) {
  const known = colorMap.get(id);
  if (known) return known;
  const palette = PALETTE;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return palette[h % palette.length];
}
