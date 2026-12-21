"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import {
  deleteCampaignAction,
  setActiveAction,
} from "@/app/admin/(panel)/campaigns/actions";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

/** Publish switch for one row of the campaign list. */
export function PublishSwitch({
  id,
  isActive,
  seenAt,
}: {
  id: string;
  isActive: boolean;
  /** When the version in the list was saved. */
  seenAt: Date;
}) {
  const [pending, start] = useTransition();
  return (
    <Switch
      checked={isActive}
      disabled={pending}
      aria-label={isActive ? "Unpublish" : "Publish"}
      onCheckedChange={(next) => start(() => setActiveAction(id, next, seenAt))}
    />
  );
}

/** Delete, with a confirm. Only offered when the campaign has no donations. */
export function DeleteCampaignButton({
  id,
  title,
}: {
  id: string;
  title: string;
}) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        variant="destructive"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(`Delete "${title}"? This cannot be undone.`))
            return;
          start(async () => {
            const error = await deleteCampaignAction(id);
            if (error) setMessage(error);
          });
        }}
      >
        {pending ? <Loader2 className="animate-spin" /> : <Trash2 />}
        Delete campaign
      </Button>
      {message && <p className="text-xs text-destructive">{message}</p>}
    </div>
  );
}
