import { Redirect } from "expo-router";

import { LoadingState, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { mobileRoutes } from "@classpulse/shared";

export default function IndexRoute() {
  const { session, loading } = useAuth();
  if (loading) {
    return (
      <Screen>
        <LoadingState label="Restoring your session…" />
      </Screen>
    );
  }
  return <Redirect href={session ? mobileRoutes.schools() : mobileRoutes.login()} />;
}
