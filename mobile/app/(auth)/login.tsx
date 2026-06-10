import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { authApi } from "../../src/api/auth";
import { cartApi } from "../../src/api/cart";
import { queryClient } from "../../src/api/queryClient";
import { useAuth } from "../../src/auth/store";
import { Screen } from "../../src/components/Screen";
import { Button } from "../../src/components/Button";
import { colors, font, radii, space } from "../../src/theme";
import { ApiError } from "../../src/api/client";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const setSession = useAuth((s) => s.setSession);

  const submit = async () => {
    if (!email.trim() || !password) return;
    setBusy(true);
    setErr(null);
    try {
      const tokens = await authApi.login({ email: email.trim().toLowerCase(), password });
      const pair = { access: tokens.access_token, refresh: tokens.refresh_token };
      // Persist tokens first so /auth/me carries the Authorization header.
      useAuth.setState({ tokens: pair });
      const me = await authApi.me();
      await setSession(pair, me);
      // Fold any guest cart into the now-authenticated cart, then refresh views.
      try {
        await cartApi.merge();
      } catch {
        /* non-fatal: user can still shop, merge retries on next cart write */
      }
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      router.back();
    } catch (e) {
      const msg =
        e instanceof ApiError && e.status === 401
          ? "Invalid email or password."
          : "Couldn't sign in. Please try again.";
      setErr(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.form}>
        <Field label="Email" value={email} onChange={setEmail} autoCap="none" type="email" />
        <Field label="Password" value={password} onChange={setPassword} secure />
        {err && <Text style={styles.err}>{err}</Text>}
        <Button label="Sign in" onPress={submit} loading={busy} disabled={!email || !password} />
        <Pressable onPress={() => router.replace("/(auth)/register")} style={styles.linkRow}>
          <Text style={styles.link}>New here? Create an account</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

function Field({
  label,
  value,
  onChange,
  secure,
  autoCap,
  type,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  secure?: boolean;
  autoCap?: "none" | "sentences";
  type?: "email" | "phone";
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        secureTextEntry={secure}
        autoCapitalize={autoCap ?? "sentences"}
        autoCorrect={false}
        keyboardType={type === "email" ? "email-address" : type === "phone" ? "phone-pad" : "default"}
        style={styles.input}
        placeholderTextColor={colors.textMuted}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.md, marginTop: space.md },
  label: {
    color: colors.textMuted,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  input: {
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: space.md,
    paddingVertical: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 16,
  },
  err: { color: colors.danger },
  linkRow: { alignItems: "center", marginTop: space.sm },
  link: { color: colors.primary, fontWeight: font.weight.medium },
});

export { Field };
