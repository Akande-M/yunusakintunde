import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const newsletterSchema = z.object({
  firstName: z.string().trim().max(60).optional(),
  email: z.string().trim().email("Enter a valid email address").max(255),
  /** Hidden field people never see; bots fill it in. */
  website: z.string().max(0).optional(),
});
export type NewsletterInput = z.input<typeof newsletterSchema>;

/** Joins the Kit mailing list; Kit then sends the welcome email. */
export const subscribeNewsletter = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => newsletterSchema.parse(data))
  .handler(async ({ data }) => {
    const { subscribeToKit, KitNotConfigured } = await import("@/lib/kit.server");
    try {
      await subscribeToKit(data.email.toLowerCase(), data.firstName || undefined);
    } catch (err) {
      console.error("[newsletter] Kit subscribe failed", err);
      throw new Error(
        err instanceof KitNotConfigured
          ? "Sign-ups are not available yet. Please try again later."
          : "We couldn't add you to the mailing list. Please try again in a moment.",
      );
    }
    return { ok: true as const };
  });
