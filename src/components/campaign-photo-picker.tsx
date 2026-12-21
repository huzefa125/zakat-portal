"use client";

import { Check, ImagePlus, Loader2 } from "lucide-react";
import Image from "next/image";
import { useState, type ChangeEvent, type ReactNode } from "react";
import { campaignPhotos, isUploadedPhoto } from "@/lib/campaign-image";
import { cn } from "cn";

type Upload = (form: FormData) => Promise<{ url: string } | { error: string }>;

const tile =
  "relative aspect-[16/10] overflow-hidden rounded-lg border-2 transition";

/**
 * The campaign photo: upload one, or pick a built-in photo. Submits the
 * choice as `imageId` (a built-in path or the uploaded photo's URL).
 */
export function CampaignPhotoPicker({
  value,
  onChange,
  upload,
  note,
}: {
  value: string;
  onChange: (value: string) => void;
  upload: Upload;
  /** The hint, or the server's error, shown under the photos. */
  note?: ReactNode;
}) {
  // Keep an uploaded photo on show even after picking a built-in one.
  const [uploaded, setUploaded] = useState(isUploadedPhoto(value) ? value : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const photo = event.target.files?.[0];
    event.target.value = "";
    if (!photo) return;
    if (!/^image\/(jpeg|png)$/.test(photo.type))
      return setError("Choose a JPG or PNG photo.");
    if (photo.size > 5 * 1024 * 1024)
      return setError("This photo is too big. Choose one of 5 MB or less.");
    setError("");
    setBusy(true);
    try {
      const form = new FormData();
      form.set("photo", photo);
      const result = await upload(form);
      if ("error" in result) setError(result.error);
      else {
        setUploaded(result.url);
        onChange(result.url);
      }
    } catch {
      setError(
        "Could not upload the photo. Check your internet connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const photos = [
    ...(uploaded ? [{ src: uploaded, label: "Your photo" }] : []),
    ...campaignPhotos,
  ];

  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name="imageId" value={value} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <label
          className={cn(
            tile,
            "flex cursor-pointer flex-col items-center justify-center gap-1.5 border-dashed border-border bg-muted/40 p-3 text-center text-sm hover:border-primary focus-within:border-primary",
            busy && "pointer-events-none opacity-70",
          )}
        >
          {busy ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            <ImagePlus className="size-5" />
          )}
          <span className="font-medium">
            {busy
              ? "Uploading..."
              : uploaded
                ? "Upload a different photo"
                : "Upload your own photo"}
          </span>
          <span className="text-xs text-muted-foreground">
            JPG or PNG, up to 5 MB
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png"
            className="sr-only"
            onChange={choose}
            disabled={busy}
          />
        </label>
        {photos.map((photo) => {
          const selected = value === photo.src;
          return (
            <button
              key={photo.src}
              type="button"
              onClick={() => onChange(selected ? "" : photo.src)}
              aria-pressed={selected}
              aria-label={photo.label}
              className={cn(
                tile,
                selected
                  ? "border-primary"
                  : "border-transparent hover:border-border",
              )}
            >
              <Image
                src={photo.src}
                alt={photo.label}
                fill
                sizes="200px"
                className="object-cover"
              />
              {selected && (
                <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Check className="size-3" />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : (
        note
      )}
    </div>
  );
}
