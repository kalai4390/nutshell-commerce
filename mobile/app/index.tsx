import { Redirect } from "expo-router";

/**
 * Entry route. Expo Router resolves `/` to the tabs group; this thin redirect
 * keeps deep-link handling tidy.
 */
export default function Index() {
  return <Redirect href="/(tabs)" />;
}
