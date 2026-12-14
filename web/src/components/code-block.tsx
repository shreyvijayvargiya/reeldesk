import { useEffect, useId, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { cn, copyText } from "@/lib/utils";
import { useTheme } from "./theme-provider";

export function CodeBlock({ code, lang, className }: { code: string; lang?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={cn("group relative overflow-hidden rounded-xl border bg-muted/50", className)}>
      <div className="flex items-center justify-between border-b px-3 py-1.5">
        <span className="font-mono text-[11px] text-muted-foreground">{lang ?? "text"}</span>
        <button
          onClick={async () => {
            if (await copyText(code)) {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } else toast.error("Clipboard blocked");
          }}
          className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Copy code"
        >
          <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} size={13} /> {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed scrollbar-thin">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}

let mermaidPromise: Promise<typeof import("mermaid")["default"]> | null = null;

export function Mermaid({ chart }: { chart: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { resolved } = useTheme();
  const id = "m" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    mermaidPromise ??= import("mermaid").then((m) => m.default);
    mermaidPromise
      .then(async (mermaid) => {
        mermaid.initialize({
          startOnLoad: false,
          theme: resolved === "dark" ? "dark" : "neutral",
          fontFamily: "Inter, ui-sans-serif, system-ui",
          themeVariables: resolved === "dark" ? { primaryColor: "#2a2a26", primaryBorderColor: "#ffd21f", lineColor: "#8a8a80" } : {},
        });
        const { svg } = await mermaid.render(`${id}-${resolved}`, chart);
        if (!cancelled && ref.current) ref.current.innerHTML = svg;
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [chart, resolved, id]);

  if (failed) return <CodeBlock code={chart} lang="mermaid" />;
  return <div ref={ref} className="mermaid-host flex min-h-24 justify-center overflow-x-auto rounded-xl border bg-card p-4" />;
}
