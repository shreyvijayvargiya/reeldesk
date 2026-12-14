import { Link, useRouterState } from "@tanstack/react-router";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  DashboardSquare01Icon,
  KanbanIcon,
  Calendar03Icon,
  BookOpen01Icon,
  Settings02Icon,
  UnfoldMoreIcon,
  InstagramIcon,
  Layers01Icon,
  GithubIcon,
  PlusSignIcon,
} from "@hugeicons/core-free-icons";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useHealth } from "@/lib/api";
import { channelColor, useChannelContext } from "./channel-provider";
import { useSidebar } from "./sidebar-provider";
import { BrandMark } from "./brand";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "./ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Avatar, AvatarFallback } from "./ui/misc";
import { useChannelActions } from "./channel-actions";

const NAV: { to: string; label: string; icon: IconSvgElement }[] = [
  { to: "/", label: "Dashboard", icon: DashboardSquare01Icon },
  { to: "/posts", label: "Posts", icon: KanbanIcon },
  { to: "/calendar", label: "Calendar", icon: Calendar03Icon },
];
const NAV_BOTTOM: { to: string; label: string; icon: IconSvgElement }[] = [
  { to: "/docs", label: "Docs", icon: BookOpen01Icon },
  { to: "/settings", label: "Settings", icon: Settings02Icon },
];

function ChannelAvatar({ id, label, className }: { id: string; label: string; className?: string }) {
  return (
    <Avatar className={className}>
      <AvatarFallback style={{ background: channelColor(id), color: "#111" }}>{label.replace("@", "").slice(0, 2).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}

function ChannelSwitcher({ collapsed }: { collapsed: boolean }) {
  const { channels, selected, setSelected, current, allPosts } = useChannelContext();
  const { addChannel } = useChannelActions();
  const label = current ? current.handle : "All channels";
  const sub = current ? (current.client ?? `${allPosts.filter((p) => p.channel === current.id).length} reels`) : `${channels.length} channels · ${allPosts.length} reels`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className={cn(
            "flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-sidebar-accent",
            collapsed && "justify-center",
          )}
          aria-label="Switch channel"
        >
          {current ? (
            <ChannelAvatar id={current.id} label={current.handle} />
          ) : (
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <HugeiconsIcon icon={Layers01Icon} size={16} />
            </span>
          )}
          {!collapsed && (
            <>
              <span className="grid min-w-0 flex-1 leading-tight">
                <span className="truncate text-sm font-semibold">{label}</span>
                <span className="truncate text-xs text-muted-foreground">{sub}</span>
              </span>
              <HugeiconsIcon icon={UnfoldMoreIcon} size={16} className="text-muted-foreground" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side={collapsed ? "right" : "bottom"} className="w-64">
        <DropdownMenuLabel>Channels</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => setSelected("all")}>
          <span className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <HugeiconsIcon icon={Layers01Icon} size={13} />
          </span>
          All channels
          <DropdownMenuShortcut>{selected === "all" ? "●" : allPosts.length}</DropdownMenuShortcut>
        </DropdownMenuItem>
        {channels.map((c) => (
          <DropdownMenuItem key={c.id} onSelect={() => setSelected(c.id)}>
            <ChannelAvatar id={c.id} label={c.handle} className="size-6 rounded-md" />
            <span className="grid min-w-0 leading-tight">
              <span className="truncate">{c.handle}</span>
              {c.client && <span className="truncate text-xs text-muted-foreground">{c.client}</span>}
            </span>
            <DropdownMenuShortcut>{selected === c.id ? "●" : allPosts.filter((p) => p.channel === c.id).length}</DropdownMenuShortcut>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => addChannel()}>
          <span className="flex size-6 items-center justify-center rounded-md border border-dashed">
            <HugeiconsIcon icon={PlusSignIcon} size={13} />
          </span>
          <span className="text-muted-foreground">Add a channel</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NavItem({ to, label, icon, collapsed, count, onNavigate }: { to: string; label: string; icon: IconSvgElement; collapsed: boolean; count?: number; onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
  const link = (
    <Link
      to={to}
      onClick={onNavigate}
      className={cn(
        "relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground",
        active && "bg-sidebar-accent text-sidebar-foreground",
        collapsed && "justify-center px-0",
      )}
    >
      {active && <motion.span layoutId="nav-active" className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-brand" />}
      <HugeiconsIcon icon={icon} size={18} />
      {!collapsed && <span className="flex-1 truncate">{label}</span>}
      {!collapsed && count !== undefined && count > 0 && <span className="rounded-md bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">{count}</span>}
    </Link>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

function SidebarBody({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { channels, allPosts, posts } = useChannelContext();
  const health = useHealth();
  const { addChannel } = useChannelActions();
  const readyCount = posts.filter((p) => p.status === "ready").length;
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="flex h-full flex-col gap-2 p-2">
      <div className={cn("flex items-center gap-2 px-1.5 pt-1.5 pb-2", collapsed && "justify-center px-0")}>
        <BrandMark className="size-7 shrink-0" />
        {!collapsed && (
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight">ReelDesk</div>
            <div className="text-[11px] text-muted-foreground">Instagram CRM for Claude Code</div>
          </div>
        )}
      </div>

      <ChannelSwitcher collapsed={collapsed} />

      <Link
        to="/new"
        onClick={onNavigate}
        className="mt-1 flex h-9 items-center justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
        aria-label="New reel"
      >
        <HugeiconsIcon icon={PlusSignIcon} size={16} />
        {!collapsed && "New reel"}
      </Link>

      <nav className="mt-2 flex flex-col gap-0.5">
        {!collapsed && <div className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Workspace</div>}
        {NAV.map((n) => (
          <NavItem key={n.to} {...n} collapsed={collapsed} count={n.to === "/posts" ? readyCount : undefined} onNavigate={onNavigate} />
        ))}
      </nav>

      <nav className="mt-3 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto scrollbar-thin">
        {!collapsed && (
          <div className="flex items-center justify-between px-2.5 pb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Channels</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <button onClick={() => { addChannel(); onNavigate?.(); }} className="rounded-md p-0.5 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground" aria-label="Add channel">
                  <HugeiconsIcon icon={PlusSignIcon} size={14} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Add channel</TooltipContent>
            </Tooltip>
          </div>
        )}
        {channels.map((c) => {
          const to = `/channels/${c.id}`;
          const active = pathname === to;
          const item = (
            <Link
              key={c.id}
              to="/channels/$channelId"
              params={{ channelId: c.id }}
              onClick={onNavigate}
              className={cn(
                "flex h-9 items-center gap-2.5 rounded-lg px-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground",
                active && "bg-sidebar-accent text-sidebar-foreground",
                collapsed && "justify-center px-0",
              )}
            >
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: channelColor(c.id) }} />
              {!collapsed && (
                <>
                  <span className="flex-1 truncate">{c.handle}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{allPosts.filter((p) => p.channel === c.id).length}</span>
                </>
              )}
            </Link>
          );
          return collapsed ? (
            <Tooltip key={c.id}>
              <TooltipTrigger asChild>{item}</TooltipTrigger>
              <TooltipContent side="right">{c.handle}</TooltipContent>
            </Tooltip>
          ) : (
            item
          );
        })}
        {channels.length === 0 && !collapsed && (
          <button onClick={() => addChannel()} className="mx-1 mt-1 flex items-center gap-2 rounded-lg border border-dashed px-2.5 py-2 text-left text-xs text-muted-foreground hover:bg-sidebar-accent">
            <HugeiconsIcon icon={PlusSignIcon} size={14} /> Add your first channel
          </button>
        )}
        {collapsed && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button onClick={() => addChannel()} className="flex h-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-sidebar-accent" aria-label="Add channel">
                <HugeiconsIcon icon={PlusSignIcon} size={16} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Add channel</TooltipContent>
          </Tooltip>
        )}
      </nav>

      <nav className="flex flex-col gap-0.5">
        {NAV_BOTTOM.map((n) => (
          <NavItem key={n.to} {...n} collapsed={collapsed} onNavigate={onNavigate} />
        ))}
      </nav>

      <div className={cn("mt-1 rounded-lg border bg-background/60 p-2.5", collapsed && "flex justify-center border-0 bg-transparent p-1")}>
        {collapsed ? (
          <span className={cn("size-2.5 rounded-full", health.data?.apiKeyConfigured ? "bg-success" : "bg-warning")} />
        ) : (
          <div className="flex items-center gap-2 text-xs">
            <span className={cn("size-2 shrink-0 rounded-full", health.isError ? "bg-destructive" : health.data?.apiKeyConfigured ? "bg-success" : "bg-warning")} />
            <span className="flex-1 truncate text-muted-foreground">
              {health.isError ? "API offline" : health.data?.apiKeyConfigured ? `${health.data.provider} · API key set` : "API key missing"}
            </span>
            <a href="https://github.com/shreyvijayvargiya/reeldesk" target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground" aria-label="GitHub">
              <HugeiconsIcon icon={GithubIcon} size={15} />
            </a>
          </div>
        )}
      </div>
      {!collapsed && (
        <div className="flex items-center gap-1.5 px-1 pb-1 text-[11px] text-muted-foreground">
          <HugeiconsIcon icon={InstagramIcon} size={12} /> {posts.filter((p) => p.status === "published").length} published · {posts.filter((p) => p.status === "scheduled").length} scheduled
        </div>
      )}
    </div>
  );
}

export function AppSidebar() {
  const { collapsed, mobileOpen, setMobileOpen } = useSidebar();
  return (
    <>
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 border-r bg-sidebar transition-[width] duration-200 ease-out md:block",
          collapsed ? "w-[60px]" : "w-64",
        )}
      >
        <SidebarBody collapsed={collapsed} />
      </aside>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="bg-sidebar p-0" hideClose>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">ReelDesk navigation and channels</SheetDescription>
          <SidebarBody collapsed={false} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
    </>
  );
}
