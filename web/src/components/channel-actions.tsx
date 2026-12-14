import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { UserAdd01Icon, InstagramIcon, Download04Icon, Tick02Icon, Loading03Icon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import { useAddChannel, useConnectChannel, useImportRecent, useRemoveChannel } from "@/lib/api";
import type { Channel } from "@/lib/types";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/misc";
import { ConfirmDialog, CheckRow } from "./confirm-dialog";
import { useChannelContext } from "./channel-provider";

const COLORS = ["#ffd21f", "#a78bfa", "#fb923c", "#4ade80", "#f472b6", "#38bdf8", "#7c9cff", "#a3e635"];

function timezones(): string[] {
  try {
    return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf("timeZone");
  } catch {
    return ["UTC", "Asia/Kolkata", "Europe/London", "America/New_York", "America/Los_Angeles"];
  }
}

const Ctx = createContext<{ addChannel: () => void; removeChannel: (c: Channel) => void; connect: (c: Channel) => void }>({
  addChannel: () => {},
  removeChannel: () => {},
  connect: () => {},
});
export const useChannelActions = () => useContext(Ctx);

function AddChannelDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const add = useAddChannel();
  const connect = useConnectChannel();
  const importer = useImportRecent();
  const { setSelected } = useChannelContext();
  const tzs = useMemo(timezones, []);
  const [handle, setHandle] = useState("");
  const [client, setClient] = useState("");
  const [timezone, setTimezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  const [color, setColor] = useState(COLORS[1]);
  const [providerUser, setProviderUser] = useState("");
  const [created, setCreated] = useState<Channel | null>(null);
  const [connected, setConnected] = useState(false);

  const reset = () => {
    setHandle("");
    setClient("");
    setProviderUser("");
    setCreated(null);
    setConnected(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HugeiconsIcon icon={UserAdd01Icon} size={20} /> {created ? `Connect ${created.handle}` : "Add an Instagram channel"}
          </DialogTitle>
          <DialogDescription>
            {created
              ? "Link the Instagram account through your posting provider, then pull in the last 30 days of posts with their analytics."
              : "A channel is one Instagram account. It gets its own folder in content/ and its own posting profile."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 text-xs">
          {["Details", "Connect", "Import"].map((s, i) => {
            const step = created ? (connected ? 2 : 1) : 0;
            return (
              <div key={s} className="flex flex-1 items-center gap-2">
                <span className={cn("flex size-6 items-center justify-center rounded-full border text-[11px] font-semibold", i <= step && "border-primary bg-primary text-primary-foreground")}>
                  {i < step ? <HugeiconsIcon icon={Tick02Icon} size={12} /> : i + 1}
                </span>
                <span className={cn(i <= step ? "text-foreground" : "text-muted-foreground")}>{s}</span>
                {i < 2 && <span className="h-px flex-1 bg-border" />}
              </div>
            );
          })}
        </div>

        {!created ? (
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="ac-handle">Instagram handle</Label>
              <Input id="ac-handle" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@yourbrand" autoFocus />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="ac-tz">Timezone (for scheduling)</Label>
                <select
                  id="ac-tz"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="h-9 rounded-md border border-input bg-transparent px-2.5 text-sm shadow-xs outline-none dark:bg-input/30"
                >
                  {tzs.map((t) => (
                    <option key={t} value={t} className="bg-popover">
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ac-client">Client name (optional)</Label>
                <Input id="ac-client" value={client} onChange={(e) => setClient(e.target.value)} placeholder="For agency work" />
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Colour</Label>
              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={cn("size-7 rounded-full ring-offset-2 ring-offset-background transition", color === c && "ring-2 ring-foreground")}
                    style={{ background: c }}
                    aria-label={`Colour ${c}`}
                  />
                ))}
              </div>
            </div>
            <details className="text-sm">
              <summary className="cursor-pointer text-muted-foreground">Advanced: existing provider profile</summary>
              <div className="mt-2 grid gap-2">
                <Input value={providerUser} onChange={(e) => setProviderUser(e.target.value)} placeholder="Upload-Post profile username (leave empty to create one)" />
              </div>
            </details>
          </div>
        ) : (
          <div className="grid gap-3">
            <div className="grid gap-3 rounded-xl border p-4">
              <div className="flex items-center gap-2 font-medium">
                <HugeiconsIcon icon={InstagramIcon} size={17} /> 1. Connect Instagram
              </div>
              <p className="text-sm text-muted-foreground">Opens Upload-Post's secure connect page in a new tab (link valid 48h). Use an Instagram Business or Creator account.</p>
              <Button
                className="w-fit"
                disabled={connect.isPending}
                onClick={async () => {
                  await connect.mutateAsync(created.id);
                  setConnected(true);
                }}
              >
                {connect.isPending && <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />}
                {connected ? "Open connect page again" : "Connect Instagram"}
              </Button>
            </div>
            <div className={cn("grid gap-3 rounded-xl border p-4", !connected && "opacity-60")}>
              <div className="flex items-center gap-2 font-medium">
                <HugeiconsIcon icon={Download04Icon} size={17} /> 2. Import the last 30 days
              </div>
              <p className="text-sm text-muted-foreground">After you finish connecting, pull in recent posts with covers, captions and analytics.</p>
              <Button
                variant="outline"
                className="w-fit"
                disabled={!connected || importer.isPending}
                onClick={async () => {
                  await importer.mutateAsync({ id: created.id, days: 30 });
                  onOpenChange(false);
                  reset();
                }}
              >
                {importer.isPending && <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />}
                Import recent posts
              </Button>
            </div>
          </div>
        )}

        <DialogFooter>
          {!created ? (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                disabled={!handle.trim() || add.isPending}
                onClick={async () => {
                  const c = await add.mutateAsync({ handle, timezone, client: client || undefined, color, providerUser: providerUser || undefined });
                  setCreated(c);
                  setSelected(c.id);
                }}
              >
                {add.isPending && <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />}
                Add channel
              </Button>
            </>
          ) : (
            <Button
              variant="ghost"
              onClick={() => {
                onOpenChange(false);
                reset();
              }}
            >
              Finish later
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RemoveChannelDialog({ channel, onDone }: { channel: Channel | null; onDone: () => void }) {
  const remove = useRemoveChannel();
  const { allPosts, setSelected } = useChannelContext();
  const [cancelScheduled, setCancelScheduled] = useState(true);
  const [deleteFiles, setDeleteFiles] = useState(false);
  const [deleteProfile, setDeleteProfile] = useState(false);
  const posts = channel ? allPosts.filter((p) => p.channel === channel.id) : [];
  const scheduled = posts.filter((p) => p.status === "scheduled").length;

  return (
    <ConfirmDialog
      open={Boolean(channel)}
      onOpenChange={(o) => !o && onDone()}
      title={`Remove ${channel?.handle ?? "channel"}?`}
      description="The channel disappears from ReelDesk. Choose what else to clean up. Reels already live on Instagram are not affected."
      confirmText={channel?.handle}
      confirmLabel="Remove channel"
      onConfirm={async () => {
        if (!channel) return;
        await remove.mutateAsync({ id: channel.id, cancelScheduled, deleteFiles, deleteProfile });
        setSelected("all");
        onDone();
      }}
    >
      <div className="grid gap-2">
        <CheckRow checked={cancelScheduled} onChange={setCancelScheduled} label={`Cancel ${scheduled} scheduled reel(s)`} hint="Recommended. Otherwise they still go live at their time." />
        <CheckRow checked={deleteFiles} onChange={setDeleteFiles} label={`Delete content/${channel?.id ?? ""}/ (${posts.length} reels)`} hint="Permanently removes the videos, covers and post.json files." />
        <CheckRow checked={deleteProfile} onChange={setDeleteProfile} label="Delete the posting provider profile" hint="Disconnects the Instagram account from Upload-Post." />
      </div>
    </ConfirmDialog>
  );
}

export function ChannelActionsProvider({ children }: { children: ReactNode }) {
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Channel | null>(null);
  const connect = useConnectChannel();
  return (
    <Ctx.Provider value={{ addChannel: () => setAdding(true), removeChannel: setRemoving, connect: (c) => connect.mutate(c.id) }}>
      {children}
      <AddChannelDialog open={adding} onOpenChange={setAdding} />
      <RemoveChannelDialog channel={removing} onDone={() => setRemoving(null)} />
    </Ctx.Provider>
  );
}
