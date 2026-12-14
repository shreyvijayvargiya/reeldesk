import { useEffect, useRef } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { HugeiconsIcon } from "@hugeicons/react";
import { SidebarLeftIcon, Sun03Icon, Moon02Icon, ComputerIcon, Search01Icon, PlusSignIcon, GithubIcon } from "@hugeicons/core-free-icons";
import { useTheme, type Theme } from "./theme-provider";
import { useSidebar } from "./sidebar-provider";
import { useSearch } from "./search-provider";
import { useChannelContext } from "./channel-provider";
import { Button } from "./ui/button";
import { Input, Kbd, Separator } from "./ui/misc";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "./ui/dropdown-menu";

const TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/posts": "Posts",
  "/calendar": "Calendar",
  "/docs": "Docs",
  "/settings": "Settings",
  "/new": "New reel",
};

export function SiteHeader() {
  const { toggle } = useSidebar();
  const { theme, resolved, setTheme } = useTheme();
  const { query, setQuery } = useSearch();
  const { current } = useChannelContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const title = TITLES[pathname] ?? (pathname.startsWith("/channels/") ? "Channel" : "ReelDesk");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur-md supports-[backdrop-filter]:bg-background/70 sm:px-4">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label="Toggle sidebar">
            <HugeiconsIcon icon={SidebarLeftIcon} size={18} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          Toggle sidebar <span className="ml-1 opacity-70">⌘B</span>
        </TooltipContent>
      </Tooltip>
      <Separator orientation="vertical" className="mx-1 !h-5" />
      <div className="flex min-w-0 items-center gap-1.5 text-sm">
        <span className="font-semibold">{title}</span>
        {current && pathname !== "/docs" && pathname !== "/settings" && (
          <span className="hidden truncate text-muted-foreground sm:inline">/ {current.handle}</span>
        )}
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <div className="relative hidden md:block">
          <HugeiconsIcon icon={Search01Icon} size={15} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && pathname !== "/posts") navigate({ to: "/posts" });
            }}
            placeholder="Search reels…"
            className="h-8 w-56 pr-12 pl-8 lg:w-72"
            aria-label="Search reels"
          />
          <Kbd className="absolute top-1/2 right-2 -translate-y-1/2">⌘K</Kbd>
        </div>

        <Button size="sm" className="hidden sm:inline-flex" asChild>
          <Link to="/new">
            <HugeiconsIcon icon={PlusSignIcon} size={16} /> New reel
          </Link>
        </Button>
        <Button size="icon-sm" className="sm:hidden" asChild>
          <Link to="/new" aria-label="New reel">
            <HugeiconsIcon icon={PlusSignIcon} size={16} />
          </Link>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Change theme">
              <HugeiconsIcon icon={resolved === "dark" ? Moon02Icon : Sun03Icon} size={18} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuLabel>Theme</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)}>
              <DropdownMenuRadioItem value="light">
                <HugeiconsIcon icon={Sun03Icon} size={16} /> Light
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark">
                <HugeiconsIcon icon={Moon02Icon} size={16} /> Dark
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system">
                <HugeiconsIcon icon={ComputerIcon} size={16} /> System
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button variant="ghost" size="icon-sm" asChild className="hidden sm:inline-flex">
          <a href="https://github.com/shreyvijayvargiya/reeldesk" target="_blank" rel="noreferrer" aria-label="GitHub repository">
            <HugeiconsIcon icon={GithubIcon} size={18} />
          </a>
        </Button>
      </div>
    </header>
  );
}
