"use client";

import { CampaignPhotoPicker } from "@/components/campaign-photo-picker";
import { RULES } from "@/lib/input-rules";
import { Loader2 } from "lucide-react";
import { useActionState, useState } from "react";
import {
  saveCampaignAction,
  uploadCampaignPhotoAction,
  type CampaignFormState,
} from "@/app/org/(portal)/actions";
import { SectionCard } from "@/components/admin/section-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";
import {
  CATEGORY_LABELS,
  ZAKAT_CATEGORIES,
} from "@/modules/campaigns/categories";
import type { OrgCampaign } from "@/modules/orgs";
import { FormSelect } from "@/components/form-select";
import { useFieldErrors } from "@/components/use-field-errors";
import { useScrollToError } from "@/components/use-scroll-to-error";
import { NO_REPLY, orProblem } from "@/lib/or-problem";
import { keepValues } from "./keep-values";

/** The request form: title, story, type, category, goal and a photo. */
export function OrgCampaignForm({
  campaign,
  types,
}: {
  campaign?: OrgCampaign;
  /** Campaign types an admin has set up ("Help a child"). */
  types: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<CampaignFormState, FormData>(
    orProblem(saveCampaignAction.bind(null, campaign?.id ?? null), {
      ok: false,
      message: NO_REPLY,
    }),
    null,
  );
  const { errors, stale, formProps } = useFieldErrors(state, {
    title: "Give the campaign a title.",
    story: "Write what the money is for, who it helps and how.",
    category: "Choose the zakat category this campaign is for.",
    typeId: "Choose the type of campaign.",
    goal: "Enter the goal in dollars, like 25000.",
  });
  const [imageId, setImageId] = useState(campaign?.imageId ?? "");
  const [story, setStory] = useState(campaign?.story ?? "");
  const ref = useScrollToError(state?.ok ? null : state);

  return (
    <form
      ref={ref}
      onSubmit={keepValues(action)}
      {...formProps}
      className="flex flex-col gap-4"
    >
      <SectionCard title="Campaign">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              minLength={3}
              data-invalid="Give the campaign a title of at least 3 characters."
              name="title"
              defaultValue={campaign?.title}
              maxLength={120}
              required
              aria-invalid={Boolean(errors.title)}
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title}</p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="story">Story</Label>
            <Textarea
              id="story"
              minLength={30}
              data-invalid="Tell donors what the money is for (at least 30 characters)."
              name="story"
              rows={8}
              maxLength={2000}
              value={story}
              onChange={(e) => setStory(e.target.value)}
              required
              aria-invalid={Boolean(errors.story)}
            />
            <p
              className={cn(
                "text-xs",
                errors.story ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {errors.story ??
                `What the money is for, who it helps and how. ${story.length} / 2000`}
            </p>
          </div>
          <div className="flex max-w-md flex-col gap-1.5">
            <Label htmlFor="category">Zakat category</Label>
            <FormSelect
              id="category"
              name="category"
              defaultValue={campaign?.category ?? ""}
              required
              invalid={Boolean(errors.category)}
              placeholder="Choose a category"
              options={ZAKAT_CATEGORIES.map((c) => ({
                value: c,
                label: CATEGORY_LABELS[c],
              }))}
            />
            <p
              className={cn(
                "text-xs",
                errors.category ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {errors.category ??
                "Which of the eight zakat categories the money goes to."}
            </p>
          </div>
          <div className="flex max-w-md flex-col gap-1.5">
            <Label htmlFor="typeId">Campaign type</Label>
            <FormSelect
              id="typeId"
              name="typeId"
              defaultValue={campaign?.typeId ?? ""}
              required
              invalid={Boolean(errors.typeId)}
              placeholder="Choose a type"
              options={types.map((t) => ({ value: t.id, label: t.name }))}
            />
            <p
              className={cn(
                "text-xs",
                errors.typeId ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {errors.typeId ??
                "What kind of campaign this is. Donors can filter by it."}
            </p>
          </div>
          <div className="flex max-w-60 flex-col gap-1.5">
            <Label htmlFor="goal">Goal (USD)</Label>
            <Input
              id="goal"
              {...RULES.goal}
              name="goal"
              inputMode="decimal"
              placeholder="25000"
              defaultValue={
                campaign?.goalCents ? String(campaign.goalCents / 100) : ""
              }
              required
              aria-invalid={Boolean(errors.goal)}
            />
            {errors.goal && (
              <p className="text-xs text-destructive">{errors.goal}</p>
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Photo">
        <CampaignPhotoPicker
          value={imageId}
          onChange={setImageId}
          upload={uploadCampaignPhotoAction}
          note={
            <p
              className={cn(
                "text-xs",
                errors.imageId ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {errors.imageId ??
                "Upload a photo of your work, or pick one of ours. With none, the site uses a stand-in photo."}
            </p>
          }
        />
      </SectionCard>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Send for review
        </Button>
        {state && !state.ok && !stale && (
          <p role="alert" className="text-sm text-destructive">
            {state.message ?? "Fix the highlighted fields and send again."}
          </p>
        )}
      </div>
    </form>
  );
}
