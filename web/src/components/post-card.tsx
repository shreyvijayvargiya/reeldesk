import { motion } from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlayIcon, EyeIcon, FavouriteIcon, Comment01Icon, Clock01Icon } from "@hugeicons/core-free-icons";
import { cn, compact, relativeDay } from "@/lib/utils";
import { coverUrl } from "@/lib/api";
import type { Post } from "@/lib/types";
import { StatusBadge } from "./status-badge";
import { channelColor, useChannelContext } from "./channel-provider";
import { usePostSheet } from "./post-sheet";

export function PostCard({ post, variant = "grid" }: { post: Post; variant?: "grid" | "compact" }) {
  const { open } = usePostSheet();
  const { channels } = useChannelContext();
  const channel = channels.find((c) => c.id === post.channel);
  const cover = coverUrl(post);

  if (variant === "compact") {
    return (
      <motion.button
        layout
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        onClick={() => open(post.id)}
        className="group flex w-full gap-3 rounded-xl border bg-card p-2.5 text-left shadow-xs transition-colors hover:border-foreground/20 hover:bg-accent/40"
      >
        <div className="relative aspect-[9/16] w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
          {cover && <img src={cover} alt="" loading="lazy" className="size-full object-cover" />}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-2 rounded-full" style={{ background: channelColor(post.channel) }} />
            <span className="truncate">{channel?.handle ?? post.channel}</span>
          </div>
          <p className="line-clamp-2 text-sm leading-snug font-medium">{post.title || post.caption.split("\n")[0]}</p>
          <div className="mt-auto flex items-center gap-2">
            <StatusBadge status={post.status} />
            {post.scheduledAt && post.status === "scheduled" && (
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <HugeiconsIcon icon={Clock01Icon} size={12} /> {relativeDay(post.scheduledAt)}
              </span>
            )}
          </div>
        </div>
      </motion.button>
    );
  }

  return (
    <motion.button
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      onClick={() => open(post.id)}
      className="group flex w-full flex-col overflow-hidden rounded-xl border bg-card text-left shadow-xs transition-shadow hover:shadow-lg"
    >
      <div className="relative aspect-[9/16] w-full overflow-hidden bg-muted">
        {cover && <img src={cover} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-2">
          <StatusBadge status={post.status} className="bg-background/85 backdrop-blur" />
        </div>
        <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
          <span className="flex size-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur">
            <HugeiconsIcon icon={PlayIcon} size={20} />
          </span>
        </div>
        {post.stats && (
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-black/75 to-transparent p-2.5 pt-8 text-xs text-white">
            <span className="flex items-center gap-1"><HugeiconsIcon icon={EyeIcon} size={13} />{compact(post.stats.views)}</span>
            <span className="flex items-center gap-1"><HugeiconsIcon icon={FavouriteIcon} size={13} />{compact(post.stats.likes)}</span>
            <span className="flex items-center gap-1"><HugeiconsIcon icon={Comment01Icon} size={13} />{compact(post.stats.comments)}</span>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-1.5 p-3">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="size-2 rounded-full" style={{ background: channelColor(post.channel) }} />
          <span className="truncate">{channel?.handle ?? post.channel}</span>
          <span className={cn("ml-auto shrink-0", post.status === "scheduled" && "text-info")}>
            {post.status === "scheduled" ? relativeDay(post.scheduledAt) : relativeDay(post.publishedAt ?? post.createdAt)}
          </span>
        </div>
        <p className="line-clamp-2 text-sm leading-snug">{post.title || post.caption.split("\n")[0]}</p>
      </div>
    </motion.button>
  );
}
