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

async function kitGet(path: string, key: string) {
  const res = await fetch(`${process.env["KIT_API_BASE"] || KIT_API}${path}`, {
    headers: { accept: "application/json", "X-Kit-Api-Key": key },
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, body };
}

export type KitCheck = {
  label: string;
  ok: boolean;
  detail: string;
};

/**
 * Step-by-step check of the mailing-list set-up, as the live server sees it: the key, the
 * account, the welcome tag and (optionally) one subscriber's state and tags.
 */
export async function diagnoseKit(email?: string): Promise<KitCheck[]> {
  const out: KitCheck[] = [];
  const key = process.env["KIT_API_KEY"];
  const tag = process.env["KIT_TAG_ID"] || DEFAULT_TAG_ID;
  if (!key) {
    out.push({
      label: "API key on the server",
      ok: false,
      detail:
        "KIT_API_KEY is not set on this server. Add it in Vercel (Settings → Environment Variables, then Redeploy) or cPanel (Setup Node.js App → Environment variables, then Restart).",
    });
    return out;
  }
  out.push({
    label: "API key on the server",
    ok: true,
    detail: `Set (…${key.slice(-4)}). Tag in use: ${tag}${process.env["KIT_TAG_ID"] ? " (from KIT_TAG_ID)" : ""}.`,
  });

  const acc = await kitGet("/account", key);
  if (!acc.ok) {
    out.push({
      label: "Kit accepts the key",
      ok: false,
      detail: `Kit refused the key (HTTP ${acc.status}). Check it is a v4 API key from Kit → Settings → Developer, copied in full, then redeploy/restart.`,
    });
    return out;
  }
  const account = (acc.body["account"] ?? {}) as Record<string, unknown>;
  out.push({
    label: "Kit accepts the key",
    ok: true,
    detail: `Connected to “${String(account["name"] ?? "your Kit account")}”${account["primary_email_address"] ? ` (${String(account["primary_email_address"])})` : ""}.`,
  });

  const tags = await kitGet("/tags?per_page=1000", key);
  const list = ((tags.body["tags"] ?? []) as { id: number; name: string }[]) ?? [];
  const found = list.find((t) => String(t.id) === tag);
  out.push(
    found
      ? {
          label: "Welcome tag exists",
          ok: true,
          detail: `Tag ${tag} is “${found.name}”. Your automation must start with “Is added to tag: ${found.name}”.`,
        }
      : {
          label: "Welcome tag exists",
          ok: false,
          detail: `No tag with ID ${tag} in this Kit account. Tags found: ${list.map((t) => `${t.name} (${t.id})`).join(", ") || "none"}. Set KIT_TAG_ID to the right ID.`,
        },
  );

  if (email) {
    const s = await kitGet(
      `/subscribers?email_address=${encodeURIComponent(email)}&status=all`,
      key,
    );
    const sub = ((s.body["subscribers"] ?? []) as Record<string, unknown>[])[0];
    if (!sub) {
      out.push({
        label: `Subscriber ${email}`,
        ok: false,
        detail:
          "Not in Kit. The sign-up did not reach Kit (or used another email). Use “Send test sign-up” below.",
      });
    } else {
      const state = String(sub["state"] ?? "");
      out.push({
        label: `Subscriber ${email}`,
        ok: state === "active",
        detail:
          state === "active"
            ? `In Kit, active (added ${String(sub["created_at"] ?? "").slice(0, 10)}).`
            : `In Kit but “${state}”. Kit sends nothing to unsubscribed, bounced or complained addresses; test with a different email.`,
      });
      const t = await kitGet(`/subscribers/${String(sub["id"])}/tags`, key);
      const theirs = ((t.body["tags"] ?? []) as { id: number; name: string }[]) ?? [];
      const has = theirs.some((x) => String(x.id) === tag);
      out.push({
        label: "Subscriber has the welcome tag",
        ok: has,
        detail: has
          ? "Yes. The website did its part: if no email arrived, the Kit automation is not live, not triggered by this tag, or the email went to spam/Promotions. Note: an automation runs once per person, so re-testing with the same email sends nothing; use a new email."
          : `No (their tags: ${theirs.map((x) => x.name).join(", ") || "none"}).`,
      });
    }
  }
  return out;
}
