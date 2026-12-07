import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const input = z.object({
  email: z.string().trim().email().max(255).optional().or(z.literal("")),
  /** Also sign this email up first (a real test sign-up). */
  subscribe: z.boolean().optional(),
});

/** CMS only: checks the Kit set-up on this server, step by step. */
export const checkKitSetup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => input.parse(d))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Only CMS staff can run this check.");
    const { diagnoseKit, subscribeToKit } = await import("@/lib/kit.server");
    let subscribeError = "";
    if (data.subscribe && data.email) {
      try {
        await subscribeToKit(data.email.toLowerCase(), "Test");
      } catch (e) {
        subscribeError = e instanceof Error ? e.message : String(e);
      }
    }
    const checks = await diagnoseKit(data.email ? data.email.toLowerCase() : undefined);
    if (subscribeError)
      checks.unshift({ label: "Test sign-up sent to Kit", ok: false, detail: subscribeError });
    else if (data.subscribe && data.email)
      checks.unshift({ label: "Test sign-up sent to Kit", ok: true, detail: "Kit accepted it." });
    return checks;
  });
