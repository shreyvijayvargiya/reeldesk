import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { FileEditIcon, CheckmarkCircle02Icon, Clock01Icon, SentIcon, AlertCircleIcon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import type { PostStatus } from "@/lib/types";

export const STATUS_META: Record<PostStatus, { label: string; icon: IconSvgElement; className: string; dot: string }> = {
  draft: { label: "Draft", icon: FileEditIcon, className: "bg-muted text-muted-foreground border-transparent", dot: "bg-muted-foreground" },
  ready: { label: "Ready", icon: CheckmarkCircle02Icon, className: "bg-brand/15 text-foreground border-brand/40", dot: "bg-brand" },
  scheduled: { label: "Scheduled", icon: Clock01Icon, className: "bg-info/12 text-info border-info/30", dot: "bg-info" },
  published: { label: "Published", icon: SentIcon, className: "bg-success/12 text-success border-success/30", dot: "bg-success" },
  failed: { label: "Failed", icon: AlertCircleIcon, className: "bg-destructive/12 text-destructive border-destructive/30", dot: "bg-destructive" },
};

export function StatusBadge({ status, className }: { status: PostStatus; className?: string }) {
  const m = STATUS_META[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium", m.className, className)}>
      <HugeiconsIcon icon={m.icon} size={12} />
      {m.label}
    </span>
  );
}
