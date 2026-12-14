import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

const KEY = "reeldesk-sidebar";
const Ctx = createContext<{
  collapsed: boolean;
  mobileOpen: boolean;
  setMobileOpen: (v: boolean) => void;
  toggle: () => void;
  isMobile: boolean;
} | null>(null);

function useMediaQuery(q: string) {
  const [match, setMatch] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setMatch(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return match;
}

export function SidebarProvider({ children }: { children: ReactNode }) {
  const isMobile = useMediaQuery("(max-width: 767px)");
  const isTablet = useMediaQuery("(min-width: 768px) and (max-width: 1023px)");
  const [collapsedPref, setCollapsedPref] = useState<boolean | null>(() => {
    try {
      const v = localStorage.getItem(KEY);
      return v === null ? null : v === "1";
    } catch {
      return null;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  // tablets start with the icon rail unless the user chose otherwise
  const collapsed = collapsedPref ?? isTablet;

  const toggle = useCallback(() => {
    if (isMobile) return setMobileOpen((o) => !o);
    const next = !collapsed;
    setCollapsedPref(next);
    try {
      localStorage.setItem(KEY, next ? "1" : "0");
    } catch {}
  }, [isMobile, collapsed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  return <Ctx.Provider value={{ collapsed: !isMobile && collapsed, mobileOpen, setMobileOpen, toggle, isMobile }}>{children}</Ctx.Provider>;
}

export function useSidebar() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useSidebar must be used inside SidebarProvider");
  return ctx;
}
