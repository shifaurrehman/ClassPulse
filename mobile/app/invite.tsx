import { useState } from "react";
import { Link, router, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pressable, Text } from "react-native";

import {
  mobileRoutes,
  parseClassPulseError,
  qk,
  type AcceptSchoolInvitationResult,
} from "@classpulse/shared";

import {
  Card,
  Heading,
  Notice,
  PrimaryButton,
  Screen,
} from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { useSchoolStore } from "@/lib/school-store";
import { getSupabaseClient } from "@/lib/supabase";

export default function InviteScreen() {
  const { token: routeToken } = useLocalSearchParams<{ token?: string }>();
  const token = Array.isArray(routeToken) ? routeToken[0] : routeToken ?? "";
  const { session, loading } = useAuth();
  const queryClient = useQueryClient();
  const clearActive = useSchoolStore((state) => state.clear);
  const supabase = getSupabaseClient();
  const [accepted, setAccepted] = useState<AcceptSchoolInvitationResult | null>(null);

  const accept = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("accept_school_invitation", {
        p_token: token,
      });
      if (error) throw error;
      const result = Array.isArray(data) ? data[0] : data;
      if (!result) throw new Error("The invitation could not be accepted.");
      return result as AcceptSchoolInvitationResult;
    },
    onSuccess: async (result) => {
      setAccepted(result);
      await queryClient.invalidateQueries({ queryKey: qk.schools });
    },
  });

  if (loading) {
    return (
      <Screen>
        <Heading title="Invitation" />
      </Screen>
    );
  }

  if (!token) {
    return (
      <Screen>
        <Card>
          <Heading
            title="Missing invitation"
            description="This link does not include an invitation token. Ask the Principal to send a new one."
          />
          <PrimaryButton
            label="My Schools"
            onPress={() => router.replace(mobileRoutes.schools())}
          />
        </Card>
      </Screen>
    );
  }

  if (!session) {
    return (
      <Screen>
        <Card>
          <Heading
            title="You’re invited"
            description="Sign in or create an account using the invited email address, then accept the invitation."
          />
          <PrimaryButton
            label="Sign in or create account"
            onPress={() =>
              router.push({
                pathname: "/login",
                params: { next: mobileRoutes.invite(token) },
              })
            }
          />
        </Card>
      </Screen>
    );
  }

  if (accepted) {
    return (
      <Screen>
        <Card>
          <Heading
            title={`Welcome to ${accepted.school_name}`}
            description="You joined as a Teacher. Open the School to see your assigned classes."
          />
          <PrimaryButton
            label={`Open ${accepted.school_name}`}
            onPress={() => {
              clearActive();
              router.replace(mobileRoutes.dashboard(accepted.school_id));
            }}
          />
          <Link href={mobileRoutes.schools()} asChild>
            <Pressable>
              <Text className="py-2 text-center font-semibold text-brand-700 dark:text-brand-400">
                All my Schools
              </Text>
            </Pressable>
          </Link>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Card>
        <Heading
          title="Accept your invitation"
          description={`Signed in as ${session.user.email ?? "your account"}. The invitation can only be accepted by the invited email.`}
        />
        {accept.error ? (
          <Notice>{parseClassPulseError(accept.error).message}</Notice>
        ) : null}
        <PrimaryButton
          label="Accept invitation"
          onPress={() => accept.mutate()}
          loading={accept.isPending}
        />
      </Card>
    </Screen>
  );
}
