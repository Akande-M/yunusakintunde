import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, Mail, XCircle } from "lucide-react";
import { checkKitSetup } from "@/lib/kit-admin.functions";
import type { KitCheck } from "@/lib/kit.server";
import { abtn, Card, errMsg, inputCls } from "@/components/admin/kit";

/** Sign-ups → "Mailing list (Kit)": checks the live set-up and can send a test sign-up. */
export function KitCheckCard() {
  const check = useServerFn(checkKitSetup);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<KitCheck[] | null>(null);
  const [error, setError] = useState("");

  async function run(subscribe: boolean) {
    setBusy(true);
    setError("");
    try {
      setRows(await check({ data: { email: email.trim(), subscribe } }));
    } catch (e) {
      setError(errMsg(e));
    }
    setBusy(false);
  }

  return (
    <Card>
      <h2 className="mb-1 flex items-center gap-2 text-[15px] font-bold">
        <Mail className="size-4" /> Mailing list (Kit): check the set-up
      </h2>
      <p className="mb-3 text-[12.5px] text-muted-foreground">
        Checks, from the live website server, that the Kit key works, the welcome tag exists, and
        whether an email address is in Kit with the tag. “Send test sign-up” signs the address up
        exactly as the footer form does. Use a new address each time: a Kit automation runs once per
        person.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          className={inputCls}
          type="email"
          placeholder="Email to check (optional)"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button
          className={`${abtn.outline} shrink-0`}
          disabled={busy}
          onClick={() => void run(false)}
        >
          {busy && <Loader2 className="size-4 animate-spin" />} Check set-up
        </button>
        <button
          className={`${abtn.primary} shrink-0`}
          disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim())}
          onClick={() => void run(true)}
        >
          Send test sign-up
        </button>
      </div>
      {error && <p className="mt-3 text-[13px] font-semibold text-destructive">{error}</p>}
      {rows && (
        <ul className="mt-4 divide-y divide-border rounded-sm border border-border">
          {rows.map((r, i) => (
            <li key={i} className="flex gap-3 px-3 py-2.5">
              {r.ok ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
              ) : (
                <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
              )}
              <div>
                <p className="text-[13.5px] font-bold">{r.label}</p>
                <p className="text-[13px] text-muted-foreground">{r.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
