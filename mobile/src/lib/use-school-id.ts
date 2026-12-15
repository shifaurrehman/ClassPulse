import { useLocalSearchParams } from "expo-router";

import { useSchoolStore } from "@/lib/school-store";

/** Resolve the current School id for data hooks.
 *
 *  Route params are the source of truth, but Expo Router can return an empty
 *  params object for a beat when group screens mount right after a root
 *  re-render (e.g. the post-login navigation). The workspace store rescues
 *  that flash: the school layout (app/s/[schoolId]/_layout.tsx) refuses to
 *  render children until the store's active school matches the route, so the
 *  fallback is always set by the time any school screen renders.
 *
 *  Returns "" only if both are somehow absent — every school-scoped query
 *  hook is `enabled: !!schoolId`-gated, so that degenerate case waits
 *  instead of firing requests with a garbage id. */
export function useSchoolId(): string {
  const { schoolId } = useLocalSearchParams<{ schoolId: string }>();
  const activeSchoolId = useSchoolStore((state) => state.active?.schoolId);
  return schoolId ?? activeSchoolId ?? "";
}
