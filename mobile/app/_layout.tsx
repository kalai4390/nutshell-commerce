import { useEffect, useState } from "react";
import { Slot, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClientProvider } from "@tanstack/react-query";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { useAuth } from "../src/auth/store";
import { authApi } from "../src/api/auth";
import { queryClient } from "../src/api/queryClient";
import { hydrateAnonCart } from "../src/api/anonCart";
import { FullPageLoader } from "../src/components/States";
import { AppErrorBoundary } from "../src/components/AppErrorBoundary";

SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Expo Router renders this for any uncaught render error in the route tree,
 * giving production users a recovery screen instead of a white crash.
 */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return <AppErrorBoundary error={error} retry={retry} />;
}

export default function RootLayout() {
  const [bootDone, setBootDone] = useState(false);
  const hydrate = useAuth((s) => s.hydrate);
  const tokens = useAuth((s) => s.tokens);
  const setUser = useAuth((s) => s.setUser);

  // 1. Load tokens from SecureStore and the persisted anonymous cart id.
  useEffect(() => {
    Promise.all([hydrate(), hydrateAnonCart()]).finally(() => setBootDone(true));
  }, [hydrate]);

  // 2. Once tokens are loaded, attempt to resolve the current user.
  useEffect(() => {
    if (!bootDone) return;
    if (!tokens) {
      setUser(null);
      SplashScreen.hideAsync().catch(() => {});
      return;
    }
    authApi
      .me()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => SplashScreen.hideAsync().catch(() => {}));
  }, [bootDone, tokens, setUser]);

  if (!bootDone) return <FullPageLoader />;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(auth)" options={{ presentation: "modal" }} />
          <Stack.Screen name="product/[sku]" options={{ headerShown: false }} />
          <Stack.Screen name="checkout" options={{ headerShown: true, title: "Checkout" }} />
          <Stack.Screen name="orders/[id]" options={{ headerShown: true, title: "Order" }} />
        </Stack>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
