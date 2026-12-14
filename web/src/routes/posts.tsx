import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { KanbanIcon, GridViewIcon, Search01Icon, Video01Icon } from "@hugeicons/core-free-icons";
import { AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { STATUSES, type PostStatus } from "@/lib/types";
import { Page, PageHeader, EmptyState } from "@/components/page";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/misc";
import { PostCard } from "@/components/post-card";
import { STATUS_META } from "@/components/status-badge";
import { useChannelContext } from "@/components/channel-provider";
import { matchesQuery, useSearch } from "@/components/search-provider";

export function PostsPage() {
  const { posts } = useChannelContext();
  const { query, setQuery } = useSearch();
  const [filter, setFilter] = useState<PostStatus | "all">("all");
  const visible = posts.filter((p) => matchesQuery(p, query));
  const grid = visible.filter((p) => filter === "all" || p.status === filter);

  return (
    <Page>
      <PageHeader title="Posts" description="Every reel folder in content/, grouped by where it is in the pipeline." />
      <Tabs defaultValue="board" className="gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="board">
              <HugeiconsIcon icon={KanbanIcon} size={15} /> Board
            </TabsTrigger>
            <TabsTrigger value="grid">
              <HugeiconsIcon icon={GridViewIcon} size={15} /> Grid
            </TabsTrigger>
          </TabsList>
          <div className="relative md:hidden">
            <HugeiconsIcon icon={Search01Icon} size={15} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search reels…" className="pl-8" />
          </div>
        </div>

        <TabsContent value="board" className="mt-4">
          <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 scrollbar-thin sm:mx-0 sm:px-0 xl:grid xl:grid-cols-5 xl:overflow-visible">
            {STATUSES.map((s) => {
              const col = visible.filter((p) => p.status === s);
              return (
                <section key={s} className="flex w-[78vw] shrink-0 snap-start flex-col gap-2 rounded-xl bg-muted/40 p-2 sm:w-72 xl:w-auto">
                  <header className="flex items-center gap-2 px-1.5 py-1 text-sm font-medium">
                    <span className={cn("size-2 rounded-full", STATUS_META[s].dot)} />
                    {STATUS_META[s].label}
                    <span className="ml-auto rounded-md bg-background px-1.5 text-xs tabular-nums text-muted-foreground">{col.length}</span>
                  </header>
                  <div className="flex flex-col gap-2">
                    <AnimatePresence mode="popLayout">
                      {col.map((p) => (
                        <PostCard key={p.id} post={p} variant="compact" />
                      ))}
                    </AnimatePresence>
                    {col.length === 0 && <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">Nothing here</div>}
                  </div>
                </section>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="grid" className="mt-4 flex flex-col gap-4">
          <div className="flex flex-wrap gap-1.5">
            {(["all", ...STATUSES] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  filter === s ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent",
                )}
              >
                {s === "all" ? "All" : STATUS_META[s].label} · {s === "all" ? visible.length : visible.filter((p) => p.status === s).length}
              </button>
            ))}
          </div>
          {grid.length === 0 ? (
            <EmptyState icon={Video01Icon} title="No reels match" description="Try another filter or search." />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {grid.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </Page>
  );
}
