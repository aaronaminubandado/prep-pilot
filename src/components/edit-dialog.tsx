"use client";

import { PencilIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { BusyLabel } from "@/components/busy-label";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type EditField = {
  /** Key in the PATCH body. */
  name: string;
  label: string;
  /** Current saved value. */
  value: string;
  multiline?: boolean;
  email?: boolean;
  /** One item per line; sent as an array (e.g. learning objectives). */
  asList?: boolean;
  maxLength?: number;
};

/**
 * A pencil button that opens a small form and PATCHes only the fields that
 * changed. After a save it calls `router.refresh()` so server-rendered data
 * updates; `onSaved` lets client state (such as analysis sections) update
 * straight away.
 */
export function EditDialog({
  endpoint,
  title,
  description,
  fields,
  buttonLabel,
  onSaved,
  size = "sm",
  compact = false,
}: {
  endpoint: string;
  title: string;
  description?: string;
  fields: EditField[];
  /** Accessible name for the pencil button, e.g. "Edit course name". */
  buttonLabel: string;
  onSaved?: (saved: Record<string, string | string[]>) => void;
  size?: "sm" | "lg";
  /** Smaller pencil for use inside chips and dense rows. */
  compact?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});

  function handleOpenChange(next: boolean) {
    if (next) {
      setValues(Object.fromEntries(fields.map((f) => [f.name, f.value])));
    }
    setOpen(next);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body: Record<string, string | string[]> = {};

    // Only changed fields are sent. Emptiness is checked only for changes, so
    // an existing blank value does not block saving a different field.
    for (const field of fields) {
      if (field.asList) {
        const items = (values[field.name] ?? "")
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);
        const original = field.value
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);
        if (items.join("\n") === original.join("\n")) continue;
        if (items.length === 0) {
          toast.error(`${field.label} needs at least one item`);
          return;
        }
        body[field.name] = items;
        continue;
      }

      const raw = (values[field.name] ?? "").trim();
      if (raw === field.value.trim()) continue;
      if (raw === "") {
        toast.error(`${field.label} cannot be empty`);
        return;
      }
      body[field.name] = raw;
    }

    if (Object.keys(body).length === 0) {
      setOpen(false);
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast.error(json.error ?? "Could not save changes");
        return;
      }
      toast.success("Saved");
      onSaved?.(body);
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Could not save changes");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size={compact ? "icon-xs" : "icon-sm"}
        aria-label={buttonLabel}
        title={buttonLabel}
        onClick={() => handleOpenChange(true)}
        className={compact ? "text-muted-foreground" : undefined}
      >
        <PencilIcon className={compact ? "size-3" : undefined} aria-hidden />
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className={size === "lg" ? "sm:max-w-lg" : undefined}>
          <form onSubmit={onSubmit} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              {description ? (
                <DialogDescription>{description}</DialogDescription>
              ) : null}
            </DialogHeader>

            {fields.map((field) => {
              const id = `edit-${field.name}`;
              const current = values[field.name] ?? "";
              return (
                <div key={field.name} className="grid gap-1.5">
                  <Label htmlFor={id}>{field.label}</Label>
                  {field.multiline || field.asList ? (
                    <Textarea
                      id={id}
                      rows={field.asList ? 5 : 6}
                      maxLength={field.maxLength}
                      value={current}
                      onChange={(e) =>
                        setValues((v) => ({
                          ...v,
                          [field.name]: e.target.value,
                        }))
                      }
                    />
                  ) : (
                    <Input
                      id={id}
                      type={field.email ? "email" : "text"}
                      maxLength={field.maxLength}
                      value={current}
                      onChange={(e) =>
                        setValues((v) => ({
                          ...v,
                          [field.name]: e.target.value,
                        }))
                      }
                    />
                  )}
                  {field.asList ? (
                    <p className="text-muted-foreground text-xs">
                      One item per line.
                    </p>
                  ) : null}
                </div>
              );
            })}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                <BusyLabel busy={busy} idle="Save" busyText="Saving…" />
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
