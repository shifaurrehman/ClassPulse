"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  parseClassPulseError,
  webRoutes,
  type AcceptSchoolInvitationResult,
} from "@classpulse/shared";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

function InviteContent() {
  const params = useSearchParams();
  const { session, loading } = useAuth();
  const token = params.get("token") ?? "";
  const [result, setResult] = useState<AcceptSchoolInvitationResult | null>(null);
  const supabase = getSupabaseBrowserClient();

  const accept = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("accept_school_invitation", {
        p_token: token,
      });
      if (error) throw error;
      return data as AcceptSchoolInvitationResult;
    },
    onSuccess: (res) => {
      setResult(Array.isArray(res) ? res[0] : res);
      toast.success(`You joined ${resultName(res)} as a Teacher.`);
    },
    onError: (err) => {
      toast.error(parseClassPulseError(err).message);
    },
  });

  const resultName = (res: AcceptSchoolInvitationResult) =>
    (Array.isArray(res) ? res[0] : res)?.school_name ?? "the School";

  if (!token) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Missing invitation</CardTitle>
          <CardDescription>
            This link doesn&apos;t carry an invitation token. Ask the Principal to send a fresh invite.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" asChild>
            <Link href={webRoutes.login()}>Go to sign in</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (result) {
    const r = Array.isArray(result) ? result[0] : result;
    return (
      <Card>
        <CardHeader>
          <CardTitle>Welcome to {r.school_name}!</CardTitle>
          <CardDescription>
            You are now a Teacher there. Open the School to see your classes.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Button asChild>
            <Link href={webRoutes.dashboard(r.school_id)}>Open {r.school_name}</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={webRoutes.schools()}>All my Schools</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  if (!session) {
    // AD-04: invitee signs in (or creates the account with the invited email),
    // then accepts. The email_mismatch guard keeps memberships on the
    // invited address even if they sign in with another account.
    return (
      <Card>
        <CardHeader>
          <CardTitle>You&apos;re invited to join a School</CardTitle>
          <CardDescription>
            Sign in — or create an account using the invited email — then come back to accept.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Button asChild>
            <Link
              href={`${webRoutes.login()}?next=${encodeURIComponent(`/invite?token=${encodeURIComponent(token)}`)}`}
            >
              Sign in / create account
            </Link>
          </Button>
          <p className="text-xs text-muted-foreground">
            Signed in as a different account? The invitation only works for the email it was sent to.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Accept your invitation</CardTitle>
        <CardDescription>
          You&apos;re signed in as {session.user?.email}. Accepting adds your Teacher Membership.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          onClick={() => accept.mutate()}
          disabled={accept.isPending || accept.isSuccess}
        >
          {accept.isPending ? "Accepting…" : "Accept invitation"}
        </Button>
      </CardContent>
    </Card>
  );
}

export default function InvitePage() {
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-3">
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
          <InviteContent />
        </Suspense>
        <button
          className="text-sm text-muted-foreground hover:underline"
          onClick={() => router.push(webRoutes.schools())}
        >
          ← My Schools
        </button>
      </div>
    </div>
  );
}
