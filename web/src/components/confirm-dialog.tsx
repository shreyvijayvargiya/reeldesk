import { useState, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { AlertCircleIcon, Loading03Icon } from "@hugeicons/core-free-icons";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/misc";

/**
 * Every destructive action goes through this. Optional `confirmText` makes the
 * user type a value (e.g. the channel handle) before the button unlocks.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel = "Delete",
  destructive = true,
  confirmText,
  disabled,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  confirmText?: string;
  disabled?: boolean;
  onConfirm: () => Promise<unknown> | void;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = disabled || busy || (confirmText !== undefined && typed.trim() !== confirmText);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setTyped("");
        onOpenChange(o);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {destructive && (
              <span className="flex size-8 items-center justify-center rounded-lg bg-destructive/12 text-destructive">
                <HugeiconsIcon icon={AlertCircleIcon} size={17} />
              </span>
            )}
            {title}
          </DialogTitle>
          {description && <DialogDescription className="pt-1 leading-relaxed">{description}</DialogDescription>}
        </DialogHeader>
        {children}
        {confirmText !== undefined && (
          <div className="grid gap-2">
            <Label htmlFor="confirm-text" className="text-muted-foreground">
              Type <span className="font-mono text-foreground">{confirmText}</span> to confirm
            </Label>
            <Input id="confirm-text" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={locked}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
                setTyped("");
                onOpenChange(false);
              } catch {
                /* the mutation shows its own toast */
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CheckRow({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/40">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 accent-[var(--primary)]" />
      <span className="grid gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}
