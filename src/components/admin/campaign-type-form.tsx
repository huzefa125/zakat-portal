import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AdminCampaignType } from "@/modules/admin";

/** Name in each language, link name and order of a campaign type. */
export function CampaignTypeForm({
  action,
  type,
  submit,
}: {
  action: (form: FormData) => Promise<void>;
  type?: AdminCampaignType;
  submit: string;
}) {
  const field = "flex flex-col gap-1.5 text-sm font-medium";
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        <label className={field}>
          Name in English
          <Input
            name="nameEn"
            data-missing="Enter the name in English."
            required
            minLength={2}
            maxLength={60}
            defaultValue={type?.name.en}
            placeholder="For example: Help a child"
          />
        </label>
        <label className={field}>
          Name in Urdu
          <Input
            name="nameUr"
            dir="rtl"
            maxLength={60}
            defaultValue={type?.name.ur}
            placeholder="Optional"
          />
        </label>
        <label className={field}>
          Name in Arabic
          <Input
            name="nameAr"
            dir="rtl"
            maxLength={60}
            defaultValue={type?.name.ar}
            placeholder="Optional"
          />
        </label>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <label className={field}>
          Link name
          <Input
            name="slug"
            maxLength={60}
            data-invalid="Use small letters, numbers and dashes only, like help-a-child."
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            defaultValue={type?.slug}
            placeholder="Made from the English name"
          />
          <span className="text-xs font-normal text-muted-foreground">
            Used in the page address, like ?type=help-a-child.
          </span>
        </label>
        <label className={field}>
          Order
          <Input
            name="sortOrder"
            type="number"
            min={0}
            max={9999}
            step={1}
            defaultValue={type?.sortOrder ?? 0}
          />
          <span className="text-xs font-normal text-muted-foreground">
            Lower numbers come first.
          </span>
        </label>
      </div>
      <p className="text-xs text-muted-foreground">
        Empty Urdu or Arabic names show the English name.
      </p>
      <Button type="submit" size="sm" className="w-fit">
        {submit}
      </Button>
    </form>
  );
}
