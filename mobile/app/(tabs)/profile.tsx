import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Screen } from "../../src/components/Screen";
import { Button } from "../../src/components/Button";
import { colors, font, space } from "../../src/theme";
import { useAuth } from "../../src/auth/store";
import { authApi } from "../../src/api/auth";

export default function ProfileScreen() {
  const user = useAuth((s) => s.user);
  const tokens = useAuth((s) => s.tokens);
  const signOut = useAuth((s) => s.signOut);

  const handleSignOut = async () => {
    const refresh = tokens?.refresh;
    if (refresh) {
      // Best-effort server revoke; never blocks the local clear.
      authApi.logout(refresh).catch(() => {});
    }
    await signOut();
  };

  if (!user) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text style={styles.title}>Welcome to Nutshell</Text>
          <Text style={styles.muted}>Sign in to track orders and save addresses.</Text>
          <View style={styles.actions}>
            <Button label="Sign in" onPress={() => router.push("/(auth)/login")} />
            <Button
              label="Create an account"
              variant="ghost"
              onPress={() => router.push("/(auth)/register")}
            />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ gap: space.lg }}>
        <View>
          <Text style={styles.title}>{user.name || user.email}</Text>
          <Text style={styles.muted}>{user.email}</Text>
        </View>
        <Button label="Sign out" variant="danger" onPress={handleSignOut} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md },
  title: { color: colors.text, fontSize: 22, fontWeight: font.weight.bold },
  muted: { color: colors.textMuted, fontSize: 14 },
  actions: { width: "100%", gap: space.sm, marginTop: space.md },
});
