import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/app/brand-mark";
import { ArrowRight, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/.lovable/oauth/consent")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Connect an assistant — Smart Email Sender" },
      { name: "description", content: "Review and approve a protected assistant connection to Smart Email Sender." },
      { property: "og:title", content: "Connect an assistant — Smart Email Sender" },
      { property: "og:description", content: "Review the account access requested by an external assistant." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>) => ({
    authorization_id: typeof search["authorization_id"] === "string" ? search["authorization_id"] : "",
  }),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error("This authorization link is missing its request ID.");
    const { data } = await supabase.auth.getSession();
    const next = `${location.pathname}${location.searchStr}${location.hash}`;
    if (!data.session) {
      throw redirect({ to: "/auth", search: { next } });
    }
  },
  loader: async ({ location }) => {
    const authorizationId = new URLSearchParams(location.search).get("authorization_id");
    if (!authorizationId) throw new Error("This authorization link is missing its request ID.");
    const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
    if (error) throw error;
    if (!data) throw new Error("This authorization request is no longer available.");
    if (!("authorization_id" in data)) throw redirect({ href: data.redirect_url });
    return data;
  },
  component: ConsentPage,
  errorComponent: ({ error }) => (
    <main className="orbit-mesh flex min-h-screen items-center justify-center px-4 py-10">
      <section role="alert" className="w-full max-w-xl border-2 border-border bg-card shadow-[var(--shadow-brutal-lg)]">
        <div className="border-b-2 border-border bg-destructive px-5 py-3 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-destructive-foreground">
          Connection request unavailable
        </div>
        <div className="space-y-4 p-6">
          <BrandMark />
          <h1 className="font-expanded text-2xl">This request couldn&apos;t be loaded</h1>
          <p className="text-sm text-muted-foreground">
            {error instanceof Error ? error.message : "The connection may have expired. Return to your assistant and try again."}
          </p>
          <Button asChild variant="outline"><a href="/dashboard">Return to Smart Email Sender</a></Button>
        </div>
      </section>
    </main>
  ),
});

function ConsentPage() {
  const details = Route.useLoaderData();
  const { authorization_id: authorizationId } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const scopes = details.scope.split(/\s+/).filter(Boolean);
  const consentPath = `/.lovable/oauth/consent?authorization_id=${encodeURIComponent(authorizationId)}`;
  const scopeLabel = (scope: string) => {
    if (scope === "openid") return "Confirm your account identity";
    if (scope === "profile") return "Share your basic profile";
    if (scope === "email") return "Share your email address";
    return `Additional permission requested: ${scope}`;
  };

  async function decide(approve: boolean) {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const result = approve
        ? await supabase.auth.oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
        : await supabase.auth.oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true });
      if (result.error) throw result.error;
      const target = result.data?.redirect_url;
      if (!target) throw new Error("The connection service did not return a continuation link.");
      window.location.assign(target);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The decision could not be completed. Please try again.");
      setBusy(false);
    }
  }

  return (
    <main className="orbit-mesh flex min-h-screen items-center justify-center px-4 py-10">
      <section className="w-full max-w-2xl border-2 border-border bg-card shadow-[var(--shadow-brutal-lg)]">
        <div className="airmail h-2 border-b-2 border-border" aria-hidden />
        <div className="space-y-6 p-5 sm:p-8">
          <BrandMark />
          <div>
            <p className="eyebrow">Secure account connection</p>
            <h1 className="mt-2 font-expanded text-3xl leading-tight">Connect {details.client.name} to Smart Email Sender</h1>
          </div>

          <div className="grid gap-4 border-y-2 border-border py-5 sm:grid-cols-2">
            <div className="min-w-0">
              <p className="eyebrow">Signed in as</p>
              <p className="mt-1 break-all font-semibold">{details.user.email}</p>
            </div>
            <div className="min-w-0">
              <p className="eyebrow">Client return address</p>
              <p className="mt-1 break-all text-sm">{details.redirect_uri}</p>
            </div>
          </div>

          <button
            type="button"
            className="font-mono text-xs font-semibold uppercase tracking-[0.08em] underline underline-offset-4"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const { error } = await supabase.auth.signOut();
                if (error) throw error;
                window.location.assign(`/auth?next=${encodeURIComponent(consentPath)}`);
              } catch {
                setActionError("Could not switch accounts. Please try again.");
                setBusy(false);
              }
            }}
          >
            Use a different account
          </button>

          <p className="text-sm leading-6">{details.client.name} will be able to call this app’s enabled tools while you are signed in.</p>

          <div className="space-y-3">
            <h2 className="font-expanded text-lg">What the tools can read</h2>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-6">
              <li>Your saved email templates, including their subjects and message text.</li>
              <li>Your campaign summaries and recipient engagement, including opens, resume views, and available IP, device, and location details.</li>
            </ul>
          </div>

          {scopes.length > 0 && (
            <div className="space-y-2">
              <h2 className="font-expanded text-lg">Account information requested</h2>
              <ul className="space-y-2 text-sm">
                {scopes.map((scope) => <li key={scope} className="border-l-2 border-primary pl-3">{scopeLabel(scope)}</li>)}
              </ul>
            </div>
          )}

          <p className="flex items-start gap-2 border-2 border-border bg-muted p-3 text-xs leading-5 text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden />
            This connection does not bypass this app’s permissions. It does not allow sending, replying, deleting, or changing your data.
          </p>

          {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="outline" disabled={busy} onClick={() => decide(false)}>Cancel connection</Button>
            <Button disabled={busy} onClick={() => decide(true)}>
              {busy ? "Saving your choice…" : "Approve connection"}<ArrowRight aria-hidden />
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}