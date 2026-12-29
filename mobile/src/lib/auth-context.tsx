import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import * as Linking from "expo-linking";

import { getSupabaseClient } from "@/lib/supabase";
import { useSchoolStore } from "@/lib/school-store";

interface AuthContextValue {
  session: Session | null;
  loading: boolean;
  error: string | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const supabase = getSupabaseClient();
  const queryClient = useQueryClient();
  const processedRecoveryUrl = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const handleUrl = async (url: string) => {
      if (processedRecoveryUrl.current === url) return;
      const fragment = url.split("#")[1];
      if (!fragment) return;
      const params = new URLSearchParams(fragment);
      if (params.get("type") !== "recovery") return;
      processedRecoveryUrl.current = url;
      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      if (!accessToken || !refreshToken) {
        if (active) setError("The password reset link is incomplete. Request a new link.");
        return;
      }
      const { error: recoveryError } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (active && recoveryError) setError(recoveryError.message);
    };
    const urlSubscription = Linking.addEventListener("url", ({ url }) => {
      void handleUrl(url).catch((callbackError: unknown) => {
        if (active) {
          setError(
            callbackError instanceof Error
              ? callbackError.message
              : "Unable to process the password reset link.",
          );
        }
      });
    });
    const subscription = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setError(null);
      setLoading(false);
    }).data.subscription;

    void supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!active) return;
        if (sessionError) setError(sessionError.message);
        setSession(data.session);
      })
      .catch((sessionError: unknown) => {
        if (active) {
          setError(
            sessionError instanceof Error
              ? sessionError.message
              : "Unable to restore your session.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    void Linking.getInitialURL()
      .then((url) => (url ? handleUrl(url) : undefined))
      .catch((callbackError: unknown) => {
        if (active) {
          setError(
            callbackError instanceof Error
              ? callbackError.message
              : "Unable to process the password reset link.",
          );
        }
      });

    return () => {
      active = false;
      urlSubscription.remove();
      subscription.unsubscribe();
    };
  }, [supabase]);

  const signOut = useCallback(async () => {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) throw signOutError;
    // Account switch (F04/F05): drop the previous user's cached schools and
    // selected school before another profile signs in on the same device —
    // otherwise the stale list (queried under the old session) can render
    // until the next user's fetch resolves. Mirrors web auth-context.
    queryClient.clear();
    useSchoolStore.getState().clear();
    setSession(null);
  }, [supabase, queryClient]);

  const value = useMemo(
    () => ({ session, loading, error, signOut }),
    [session, loading, error, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
