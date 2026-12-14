import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { Toaster } from "sonner";
import "./index.css";
import { ThemeProvider, useTheme } from "./components/theme-provider";
import { ChannelProvider } from "./components/channel-provider";
import { SidebarProvider } from "./components/sidebar-provider";
import { SearchProvider } from "./components/search-provider";
import { PostSheetProvider } from "./components/post-sheet";
import { ChannelActionsProvider } from "./components/channel-actions";
import { TooltipProvider } from "./components/ui/tooltip";
import { AppSidebar } from "./components/app-sidebar";
import { SiteHeader } from "./components/site-header";
import { DashboardPage } from "./routes/dashboard";
import { PostsPage } from "./routes/posts";
import { CalendarPage } from "./routes/calendar";
import { ChannelPage } from "./routes/channel";
import { DocsPage } from "./routes/docs";
import { SettingsPage } from "./routes/settings";
import { NewReelPage } from "./routes/new-reel";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 2000, retry: 1 } } });

function ThemedToaster() {
  const { resolved } = useTheme();
  return <Toaster theme={resolved} position="bottom-right" richColors closeButton />;
}

function Layout() {
  return (
    <div className="flex min-h-dvh">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <SiteHeader />
        <Outlet />
      </div>
    </div>
  );
}

const rootRoute = createRootRoute({ component: Layout });
const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: "/", component: DashboardPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/posts", component: PostsPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/calendar", component: CalendarPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/channels/$channelId", component: ChannelPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/docs", component: DocsPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/settings", component: SettingsPage }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: "/new",
    component: NewReelPage,
    validateSearch: (s: Record<string, unknown>): { date?: string; channel?: string } => ({
      date: typeof s.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? s.date : undefined,
      channel: typeof s.channel === "string" ? s.channel : undefined,
    }),
  }),
]);
const router = createRouter({ routeTree, scrollRestoration: true, defaultPreload: "intent" });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={200}>
          <ChannelProvider>
            <SearchProvider>
              <SidebarProvider>
                <ChannelActionsProvider>
                  <PostSheetProvider>
                    <RouterProvider router={router} />
                    <ThemedToaster />
                  </PostSheetProvider>
                </ChannelActionsProvider>
              </SidebarProvider>
            </SearchProvider>
          </ChannelProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
