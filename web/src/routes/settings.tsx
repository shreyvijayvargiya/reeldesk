import { HugeiconsIcon } from "@hugeicons/react";
import { Key01Icon, ServerStack01Icon, Folder01Icon, PlugSocketIcon, CheckmarkCircle02Icon, AlertCircleIcon, LinkSquare02Icon, InstagramIcon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import { useHealth, useProfiles } from "@/lib/api";
import { Page, PageHeader } from "@/components/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/code-block";
import { useChannelContext } from "@/components/channel-provider";

function Row({ ok, label, value }: { ok: boolean; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border p-3">
      <HugeiconsIcon icon={ok ? CheckmarkCircle02Icon : AlertCircleIcon} size={18} className={cn(ok ? "text-success" : "text-warning")} />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{label}</div>
        <div className="truncate font-mono text-xs text-muted-foreground">{value}</div>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const health = useHealth();
  const { channels } = useChannelContext();
  const h = health.data;
  const profiles = useProfiles(Boolean(h?.apiKeyConfigured));

  return (
    <Page className="max-w-5xl">
      <PageHeader title="Settings" description="ReelDesk has no settings database. Everything here is read from .env and content/ on disk." />

      <div className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><HugeiconsIcon icon={ServerStack01Icon} size={18} /> Status</CardTitle>
            <CardDescription>Live from GET /api/health</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            {health.isLoading ? (
              <Skeleton className="h-32" />
            ) : health.isError ? (
              <Row ok={false} label="API server" value="Not reachable — run npm run dev" />
            ) : (
              <>
                <Row ok label="API server" value={`v${h?.version} · localhost:8787`} />
                <Row ok={!h?.capabilities?.deletePublished} label="Delete live reels via API" value={h?.capabilities?.deletePublished ? "Supported" : "Not supported by Instagram Login. Delete in the app."} />
                <Row ok={Boolean(h?.apiKeyConfigured)} label="UPLOAD_POST_API_KEY" value={h?.apiKeyConfigured ? "Configured in .env" : "Missing — add it to .env in the repo root"} />
                <Row ok label="Posting provider" value={h?.provider ?? "—"} />
                <Row ok label="Content folder" value={`${h?.contentDir}/ · ${channels.length} channels`} />
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><HugeiconsIcon icon={Key01Icon} size={18} /> Posting API key</CardTitle>
            <CardDescription>Upload-Post is the default provider. The key never reaches the browser.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <ol className="grid list-decimal gap-1.5 pl-5 text-muted-foreground">
              <li>Create an account at upload-post.com (free tier, no card).</li>
              <li>Create a profile per channel and connect its Instagram Business/Creator account.</li>
              <li>Copy your API key from the dashboard's API Keys page.</li>
              <li>Put it in <code className="font-mono text-xs">.env</code> and restart <code className="font-mono text-xs">npm run dev</code>.</li>
            </ol>
            <CodeBlock lang=".env" code={`UPLOAD_POST_API_KEY=your_key_here\nPUBLISH_PROVIDER=upload-post\nPORT=8787`} />
            <Button variant="outline" size="sm" asChild className="w-fit">
              <a href="https://docs.upload-post.com" target="_blank" rel="noreferrer"><HugeiconsIcon icon={LinkSquare02Icon} size={15} /> Upload-Post docs</a>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><HugeiconsIcon icon={PlugSocketIcon} size={18} /> MCP server</CardTitle>
            <CardDescription>Already registered by .mcp.json in the repo root.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <CodeBlock lang=".mcp.json" code={`{\n  "mcpServers": {\n    "reeldesk": {\n      "command": "npx",\n      "args": ["tsx", "mcp/server.ts"]\n    }\n  }\n}`} />
            <p className="text-xs text-muted-foreground">Open Claude Code in the repo, run <code className="font-mono">/mcp</code> and approve <b>reeldesk</b>. Or add it globally: <code className="font-mono">claude mcp add reeldesk -- npx tsx /path/to/reeldesk/mcp/server.ts</code></p>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><HugeiconsIcon icon={InstagramIcon} size={18} /> Provider profiles</CardTitle>
            <CardDescription>Profiles on your Upload-Post key. A channel's providerUser must match one of these usernames (display names and IG handles are matched automatically).</CardDescription>
          </CardHeader>
          <CardContent>
            {!h?.apiKeyConfigured ? (
              <p className="text-sm text-muted-foreground">Add your API key to see profiles.</p>
            ) : profiles.isLoading ? (
              <Skeleton className="h-20" />
            ) : profiles.isError ? (
              <p className="text-sm text-destructive">{(profiles.error as Error).message}</p>
            ) : profiles.data?.length === 0 ? (
              <p className="text-sm text-muted-foreground">No profiles yet. Use “Add channel” in the sidebar; it creates one and gives you a connect link.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead className="bg-muted/50 text-xs text-muted-foreground">
                    <tr><th className="px-3 py-2 font-medium">Username (use as providerUser)</th><th className="px-3 py-2 font-medium">Display name</th><th className="px-3 py-2 font-medium">Instagram</th><th className="px-3 py-2 font-medium">Used by</th></tr>
                  </thead>
                  <tbody>
                    {profiles.data?.map((p) => {
                      const used = channels.filter((c) => [p.username, p.displayName, p.instagram].filter(Boolean).map((x) => x!.toLowerCase().replace(/^@/, "")).includes(c.providerUser.toLowerCase().replace(/^@/, "")));
                      return (
                        <tr key={p.username} className="border-t">
                          <td className="px-3 py-2 font-mono text-xs">{p.username}</td>
                          <td className="px-3 py-2">{p.displayName ?? "—"}</td>
                          <td className="px-3 py-2">{p.instagram ? `@${p.instagram}` : <span className="text-warning">not connected</span>}</td>
                          <td className="px-3 py-2 text-muted-foreground">{used.map((c) => c.handle).join(", ") || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><HugeiconsIcon icon={Folder01Icon} size={18} /> Channels</CardTitle>
            <CardDescription>Edit content/channels.json to add or change accounts.</CardDescription>
          </CardHeader>
          <CardContent>
            <CodeBlock lang="content/channels.json" code={JSON.stringify(channels.slice(0, 2), null, 2) || "[]"} />
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}
