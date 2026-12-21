import { createHash, randomUUID } from "node:crypto";

/**
 * Private file storage on Cloudinary for organization documents (ID proofs,
 * certificates). Files are uploaded as private "raw" files and can only be
 * opened through short-lived signed download links.
 *
 * Set CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>.
 */

type Config = { cloud: string; key: string; secret: string };

function config(): Config {
  const url = process.env.CLOUDINARY_URL;
  if (!url) throw new Error("CLOUDINARY_URL is not set");
  const parsed = new URL(url);
  const cloud = parsed.hostname;
  const key = decodeURIComponent(parsed.username);
  const secret = decodeURIComponent(parsed.password);
  if (!cloud || !key || !secret) throw new Error("CLOUDINARY_URL is invalid");
  return { cloud, key, secret };
}

/** Cloudinary's request signature: sorted params, then the secret, SHA-1. */
function sign(params: Record<string, string | number>, secret: string) {
  const text = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1")
    .update(text + secret)
    .digest("hex");
}

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

const KINDS = [
  { ext: "pdf", type: "application/pdf", magic: [0x25, 0x50, 0x44, 0x46] },
  { ext: "png", type: "image/png", magic: [0x89, 0x50, 0x4e, 0x47] },
  { ext: "jpg", type: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
] as const;

/**
 * Checks a file is a PDF, PNG or JPG of at most 5 MB, by its first bytes
 * (not its name), and returns its extension, or an error message.
 */
export async function checkFile(
  file: File,
): Promise<{ ext: string } | { error: string }> {
  if (!file.size) return { error: "Choose a file." };
  if (file.size > MAX_FILE_BYTES)
    return { error: "Files can be 5 MB at most." };
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const kind = KINDS.find((k) => k.magic.every((b, i) => head[i] === b));
  if (!kind) return { error: "Upload a PDF, JPG or PNG file." };
  return { ext: kind.ext };
}

/** Uploads a checked file privately; returns its id for later download. */
export async function uploadPrivate(file: File, folder: string, ext: string) {
  const { cloud, key, secret } = config();
  const params = {
    public_id: `${folder}/${randomUUID()}.${ext}`,
    timestamp: Math.floor(Date.now() / 1000),
    type: "private",
  };
  const body = new FormData();
  body.set("file", file);
  for (const [k, v] of Object.entries(params)) body.set(k, String(v));
  body.set("api_key", key);
  body.set("signature", sign(params, secret));
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloud}/raw/upload`,
    { method: "POST", body },
  );
  if (!response.ok) {
    throw new Error(`Cloudinary upload failed: ${response.status}`);
  }
  const result = (await response.json()) as { public_id: string };
  return result.public_id;
}

/** A download link that works for 10 minutes. */
export function privateDownloadUrl(fileId: string) {
  const { cloud, key, secret } = config();
  const params = {
    public_id: fileId,
    type: "private",
    expires_at: Math.floor(Date.now() / 1000) + 600,
    timestamp: Math.floor(Date.now() / 1000),
  };
  const query = new URLSearchParams({
    ...Object.fromEntries(
      Object.entries(params).map(([k, v]) => [k, String(v)]),
    ),
    api_key: key,
    signature: sign(params, secret),
  });
  return `https://api.cloudinary.com/v1_1/${cloud}/raw/download?${query}`;
}

/** Deletes a private file. Failures are logged, not thrown. */
export async function deletePrivate(fileId: string) {
  try {
    const { cloud, key, secret } = config();
    const params = {
      public_id: fileId,
      timestamp: Math.floor(Date.now() / 1000),
      type: "private",
    };
    const body = new URLSearchParams({
      ...Object.fromEntries(
        Object.entries(params).map(([k, v]) => [k, String(v)]),
      ),
      api_key: key,
      signature: sign(params, secret),
    });
    await fetch(`https://api.cloudinary.com/v1_1/${cloud}/raw/destroy`, {
      method: "POST",
      body,
    });
  } catch (error) {
    console.error(`Could not delete file ${fileId}`, error);
  }
}

/**
 * Checks an image is a JPG or PNG of at most 5 MB (by its first bytes) and
 * uploads it publicly, scaled down to at most 2000 px. Returns its https URL,
 * or an error message.
 */
export async function uploadPublicImage(
  file: File,
  folder: string,
): Promise<{ url: string } | { error: string }> {
  const checked = await checkFile(file);
  if ("error" in checked) return checked;
  if (checked.ext === "pdf") return { error: "Upload a JPG or PNG photo." };
  const { cloud, key, secret } = config();
  const params = {
    folder,
    timestamp: Math.floor(Date.now() / 1000),
    transformation: "c_limit,w_2000,h_2000",
  };
  const body = new FormData();
  body.set("file", file);
  for (const [k, v] of Object.entries(params)) body.set(k, String(v));
  body.set("api_key", key);
  body.set("signature", sign(params, secret));
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloud}/image/upload`,
    { method: "POST", body },
  );
  if (!response.ok) {
    console.error("Cloudinary image upload failed", response.status);
    return { error: "Could not upload the photo. Try again." };
  }
  const result = (await response.json()) as { secure_url: string };
  return { url: result.secure_url };
}

/** True for a photo uploaded to this site's own Cloudinary account. */
export function isOwnImageUrl(url: string) {
  if (!process.env.CLOUDINARY_URL) return false;
  const prefix = `https://res.cloudinary.com/${config().cloud}/image/upload/`;
  // Uploads come back as <prefix>v<number>/<folder>/<id>.<ext>. Anything else
  // after the prefix, such as "l_fetch:", is a change to the picture, and ".."
  // leaves this account.
  return (
    url.startsWith(prefix) &&
    /^v\d+\/[\w-]+(\/[\w-]+)*\.\w+$/.test(url.slice(prefix.length))
  );
}
