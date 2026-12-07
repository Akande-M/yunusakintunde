/*
 * Kit (formerly ConvertKit) mailing list, server side only.
 *
 * Needs the environment variable KIT_API_KEY (a Kit v4 API key, "kit_…"), set on the host
 * (Vercel → Settings → Environment Variables, or cPanel → Setup Node.js App → Environment
 * variables). Never put the key in the code: this repository is public.
 * KIT_TAG_ID is the tag that starts the welcome-email automation in Kit (default below).
 */
const KIT_API = "https://api.kit.com/v4";
const DEFAULT_TAG_ID = "26934224";

export class KitNotConfigured extends Error {}

async function kit(path: string, body: unknown, key: string) {
  const res = await fetch(`${process.env["KIT_API_BASE"] || KIT_API}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      "X-Kit-Api-Key": key,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Kit ${path} responded ${res.status}: ${text.slice(0, 300)}`);
  }
  return res.json().catch(() => ({}));
}

/**
 * Adds (or updates) the subscriber, then applies the welcome tag. Tagging is what makes Kit
 * run the "tag added → welcome email" automation, for new and returning subscribers alike.
 */
export async function subscribeToKit(email: string, firstName?: string) {
  const key = process.env["KIT_API_KEY"];
  if (!key) throw new KitNotConfigured("KIT_API_KEY is not set on the server");
  const tag = process.env["KIT_TAG_ID"] || DEFAULT_TAG_ID;
  await kit(
    "/subscribers",
    { email_address: email, ...(firstName ? { first_name: firstName } : {}), state: "active" },
    key,
  );
  await kit(`/tags/${encodeURIComponent(tag)}/subscribers`, { email_address: email }, key);
}
