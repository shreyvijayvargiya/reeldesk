import { createContext, useContext, useState, type ReactNode } from "react";
import type { Post } from "@/lib/types";

const Ctx = createContext<{ query: string; setQuery: (q: string) => void }>({ query: "", setQuery: () => {} });

export function SearchProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  return <Ctx.Provider value={{ query, setQuery }}>{children}</Ctx.Provider>;
}
export const useSearch = () => useContext(Ctx);

export function matchesQuery(p: Post, q: string) {
  if (!q.trim()) return true;
  const hay = `${p.caption} ${p.slug} ${p.channel} ${p.hashtags.join(" ")}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}
