import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Loader2 } from "lucide-react";
import { subscribeNewsletter } from "@/lib/newsletter.functions";
import { btn } from "./ui";

/** Mailing-list sign-up (Kit). Kit sends the welcome email when someone joins. */
export function NewsletterSignup() {
  const subscribe = useServerFn(subscribeNewsletter);
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // hidden from people; bots fill it in
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setState("error");
      setError("Enter a valid email address.");
      return;
    }
    setState("sending");
    try {
      await subscribe({ data: { firstName: firstName.trim(), email: email.trim(), website } });
      setState("done");
    } catch (err) {
      setState("error");
      setError(
        err instanceof Error && err.message
          ? err.message
          : "We couldn't add you to the mailing list. Please try again.",
      );
    }
  }

  const field =
    "min-h-11 w-full rounded-sm border border-on-dark-line bg-white/5 px-3.5 text-[14.5px] text-on-dark placeholder:text-on-dark-muted/70 focus:border-accent focus:outline-none";

  return (
    <div className="wrap mb-10 border-b border-on-dark-line pb-10">
      <div className="grid items-center gap-6 lg:grid-cols-[1fr_1.3fr] lg:gap-10">
        <div>
          <h2 className="font-serif text-[22px] font-semibold text-on-dark sm:text-[24px]">
            Get updates from the Senator’s office
          </h2>
          <p className="mt-1.5 text-[14px]">
            News, projects and events across Oyo Central, straight to your inbox.
          </p>
        </div>
        {state === "done" ? (
          <p
            role="status"
            className="flex items-start gap-2.5 rounded-sm border border-on-dark-line bg-white/5 px-4 py-3.5 text-[14.5px] text-on-dark"
          >
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-accent" />
            Thank you for subscribing. Please check your inbox for our welcome email.
          </p>
        ) : (
          <form onSubmit={onSubmit} noValidate aria-label="Subscribe to email updates">
            <div className="grid gap-2.5 sm:grid-cols-[0.8fr_1.2fr_auto]">
              <input
                className={field}
                placeholder="First name"
                autoComplete="given-name"
                aria-label="First name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
              <input
                className={field}
                type="email"
                required
                placeholder="Email address"
                autoComplete="email"
                aria-label="Email address"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (state === "error") setState("idle");
                }}
              />
              <input
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
                name="website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
              <button type="submit" className={btn.gold} disabled={state === "sending"}>
                {state === "sending" && <Loader2 className="size-4 animate-spin" />}
                Subscribe
              </button>
            </div>
            {state === "error" ? (
              <p role="alert" className="mt-2 text-[13px] font-semibold text-accent">
                {error}
              </p>
            ) : (
              <p className="mt-2 text-[12px]">
                Unsubscribe at any time. See our{" "}
                <Link to="/privacy" className="underline underline-offset-2 hover:text-on-dark">
                  Privacy Policy
                </Link>
                .
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
