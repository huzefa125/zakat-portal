"use client";

import { CampaignPhotoPicker } from "@/components/campaign-photo-picker";
import { RULES } from "@/lib/input-rules";
import { Check, Eye, Loader2 } from "lucide-react";
import Image from "next/image";
import { useActionState, useState } from "react";
import { flushSync } from "react-dom";
import { FormSelect } from "@/components/form-select";
import { useFieldErrors } from "@/components/use-field-errors";
import { useScrollToError } from "@/components/use-scroll-to-error";
import {
  saveCampaignAction,
  uploadCampaignPhotoAction,
  type CampaignFormState,
} from "@/app/admin/(panel)/campaigns/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { campaignImage } from "@/lib/campaign-image";
import { NO_REPLY, orProblem } from "@/lib/or-problem";
import { cn } from "cn";
import type { AdminCampaign } from "@/modules/admin";
import {
  CATEGORY_LABELS,
  ZAKAT_CATEGORIES,
} from "@/modules/campaigns/categories";
import { SectionCard } from "./section-card";

const LANGUAGES = [
  { code: "en", label: "English", dir: "ltr", required: true },
  { code: "ur", label: "Urdu", dir: "rtl", required: false },
  { code: "ar", label: "Arabic", dir: "rtl", required: false },
] as const;

type Lang = (typeof LANGUAGES)[number]["code"];
const key = (field: "title" | "description", lang: Lang) =>
  `${field}${lang.charAt(0).toUpperCase()}${lang.slice(1)}` as
    | "titleEn"
    | "titleUr"
    | "titleAr"
    | "descriptionEn"
    | "descriptionUr"
    | "descriptionAr";

/** "Ramadan food parcels!" -> "ramadan-food-parcels" */
const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export type OrganizationChoice = { id: string; name: string };

export function CampaignForm({
  campaign,
  organizations = [],
  types = [],
}: {
  campaign?: AdminCampaign;
  /** Approved organizations a campaign can raise money for. */
  organizations?: OrganizationChoice[];
  /** Campaign types ("Help a child") set up under Campaign types. */
  types?: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<CampaignFormState, FormData>(
    orProblem(saveCampaignAction.bind(null, campaign?.id ?? null), {
      ok: false,
      errors: {},
      message: NO_REPLY,
    }),
    null,
  );
  const { errors, stale, formProps } = useFieldErrors(state, {
    titleEn: "Enter the title in English.",
    descriptionEn: "Enter the description in English.",
    category: "Choose a zakat category.",
    slug: "Enter the web address.",
  });
  const [tab, setTab] = useState<string>("en");
  const formRef = useScrollToError(state && !state.ok ? state : null);

  const [title, setTitle] = useState(
    campaign?.title ?? { en: "", ur: "", ar: "" },
  );
  const [description, setDescription] = useState(
    campaign?.description ?? { en: "", ur: "", ar: "" },
  );
  const [slug, setSlug] = useState(campaign?.slug ?? "");
  // A new campaign's address follows its English title until edited by hand.
  const [slugTouched, setSlugTouched] = useState(Boolean(campaign));
  const [goal, setGoal] = useState(
    campaign?.goalCents ? String(campaign.goalCents / 100) : "",
  );
  const [imageId, setImageId] = useState(campaign?.imageId ?? "");
  const [isActive, setIsActive] = useState(campaign?.isActive ?? false);
  const [category, setCategory] = useState<string>(campaign?.category ?? "");
  const [organizationId, setOrganizationId] = useState(
    campaign?.organizationId ?? "",
  );
  const [typeId, setTypeId] = useState(campaign?.typeId ?? "");
  // The current organization stays listed even if no longer approved.
  const orgChoices =
    campaign?.organization &&
    !organizations.some((o) => o.id === campaign.organization?.id)
      ? [...organizations, campaign.organization]
      : organizations;

  const langError = (lang: Lang) =>
    errors[key("title", lang)] || errors[key("description", lang)];

  return (
    <form
      ref={formRef}
      action={action}
      {...formProps}
      onInvalidCapture={(event) => {
        formProps.onInvalidCapture(event);
        // The required text is English; its tab may be hidden behind another.
        if (/En$/.test((event.target as HTMLInputElement).name))
          flushSync(() => setTab("en"));
      }}
      className="grid gap-4 xl:grid-cols-[1fr_20rem]"
    >
      <div className="flex flex-col gap-4">
        <SectionCard title="Text">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              {LANGUAGES.map((l) => (
                <TabsTrigger key={l.code} value={l.code}>
                  {l.label}
                  {langError(l.code) && (
                    <span className="size-1.5 rounded-full bg-destructive" />
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
            {LANGUAGES.map((l) => (
              // Kept mounted, so every language is sent with the form.
              <TabsContent
                key={l.code}
                value={l.code}
                forceMount
                className="mt-4 flex flex-col gap-4 data-[state=inactive]:hidden"
              >
                {!l.required && (
                  <p className="text-xs text-muted-foreground">
                    Optional. Left empty, visitors reading {l.label} see the
                    English text.
                  </p>
                )}
                <Field
                  label="Title"
                  htmlFor={key("title", l.code)}
                  error={errors[key("title", l.code)]}
                >
                  <Input
                    id={key("title", l.code)}
                    name={key("title", l.code)}
                    dir={l.dir}
                    lang={l.code}
                    value={title[l.code]}
                    maxLength={120}
                    minLength={l.required ? 3 : undefined}
                    data-invalid="Give the campaign a title of at least 3 characters."
                    required={l.required}
                    onChange={(e) => {
                      const value = e.target.value;
                      setTitle((t) => ({ ...t, [l.code]: value }));
                      if (l.code === "en" && !slugTouched)
                        setSlug(slugify(value));
                    }}
                  />
                </Field>
                <Field
                  label="Description"
                  htmlFor={key("description", l.code)}
                  error={errors[key("description", l.code)]}
                  hint={`${description[l.code].length} / 2000`}
                >
                  <Textarea
                    id={key("description", l.code)}
                    name={key("description", l.code)}
                    dir={l.dir}
                    lang={l.code}
                    rows={6}
                    maxLength={2000}
                    minLength={l.required ? 10 : undefined}
                    data-invalid="Write a description of at least 10 characters."
                    value={description[l.code]}
                    required={l.required}
                    onChange={(e) => {
                      const value = e.target.value;
                      setDescription((d) => ({ ...d, [l.code]: value }));
                    }}
                  />
                </Field>
              </TabsContent>
            ))}
          </Tabs>
        </SectionCard>

        <SectionCard title="Details">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field
                label="Zakat category"
                htmlFor="category"
                error={errors.category}
                hint="Which of the eight zakat categories this campaign serves. Donors can browse campaigns by category."
              >
                <FormSelect
                  id="category"
                  name="category"
                  required
                  invalid={Boolean(errors.category)}
                  value={category}
                  onValueChange={setCategory}
                  placeholder="Choose a category"
                  options={ZAKAT_CATEGORIES.map((c) => ({
                    value: c,
                    label: CATEGORY_LABELS[c],
                  }))}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field
                label="Organization"
                htmlFor="organizationId"
                error={errors.organizationId}
                hint="The approved organization this campaign is for. Leave on The Hope Good for the platform's own campaigns."
              >
                <FormSelect
                  id="organizationId"
                  name="organizationId"
                  invalid={Boolean(errors.organizationId)}
                  value={organizationId}
                  onValueChange={setOrganizationId}
                  options={[
                    { value: "", label: "The Hope Good (no organization)" },
                    ...orgChoices.map((o) => ({ value: o.id, label: o.name })),
                  ]}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field
                label="Campaign type"
                htmlFor="typeId"
                error={errors.typeId}
                hint="What kind of campaign this is, such as Help a child. Donors filter the Campaigns page by it."
              >
                <FormSelect
                  id="typeId"
                  name="typeId"
                  invalid={Boolean(errors.typeId)}
                  value={typeId}
                  onValueChange={setTypeId}
                  options={[
                    { value: "", label: "No type" },
                    ...types.map((t) => ({ value: t.id, label: t.name })),
                  ]}
                />
              </Field>
            </div>
            <Field
              label="Web address"
              htmlFor="slug"
              error={errors.slug}
              hint={`/campaigns/${slug || "..."}`}
            >
              <Input
                id="slug"
                minLength={3}
                {...RULES.slug}
                name="slug"
                value={slug}
                maxLength={60}
                required
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase());
                }}
              />
            </Field>
            <Field
              label="Goal (USD)"
              htmlFor="goal"
              error={errors.goal}
              hint="Optional. With a goal, the site shows a progress bar."
            >
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground">
                  $
                </span>
                <Input
                  id="goal"
                  {...RULES.goalOrZero}
                  name="goal"
                  inputMode="decimal"
                  className="pl-6"
                  placeholder="25000"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                />
              </div>
            </Field>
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
                  "Upload a photo, or pick one. With none, the site uses a stand-in photo."}
              </p>
            }
          />
        </SectionCard>
      </div>

      <div className="flex flex-col gap-4 xl:sticky xl:top-4 xl:self-start">
        <SectionCard title="Publish">
          <label className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-medium">
                Show on the site
              </span>
              <span className="block text-xs text-muted-foreground">
                {isActive
                  ? "Visible and taking donations."
                  : "Draft: hidden from visitors."}
              </span>
            </span>
            <Switch
              name="isActive"
              checked={isActive}
              onCheckedChange={setIsActive}
            />
          </label>
          <Button type="submit" className="mt-4 w-full" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {campaign ? "Save changes" : "Create campaign"}
          </Button>
          {state?.ok && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Check className="size-3.5" /> Saved. The site shows the change
              now.
            </p>
          )}
          {state && !state.ok && !stale && (
            <p role="alert" className="mt-2 text-xs text-destructive">
              {state.message ?? "Fix the highlighted fields and save again."}
            </p>
          )}
        </SectionCard>

        <SectionCard icon={Eye} title="Preview">
          <div className="overflow-hidden rounded-lg border">
            <div className="relative aspect-[16/10]">
              <Image
                src={campaignImage(slug || "new", imageId)}
                alt=""
                fill
                sizes="320px"
                className="object-cover"
              />
            </div>
            <div className="p-3">
              <p className="font-medium leading-snug">
                {title.en || "Campaign title"}
              </p>
              <p className="mt-1 line-clamp-3 text-xs text-muted-foreground">
                {description.en || "The description shows here."}
              </p>
              {goal && Number(goal) > 0 && campaign && (
                <div className="mt-3">
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-primary"
                      style={{
                        width: `${Math.min(100, (campaign.raisedCents / (Number(goal) * 100)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </SectionCard>
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
