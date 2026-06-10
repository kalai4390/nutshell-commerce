import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { authApi } from "../../src/api/auth";
import { cartApi } from "../../src/api/cart";
import { queryClient } from "../../src/api/queryClient";
import { useAuth } from "../../src/auth/store";
import { Screen } from "../../src/components/Screen";
import { Button } from "../../src/components/Button";
import { colors, font, space } from "../../src/theme";
import { ApiError } from "../../src/api/client";
import { Field } from "./login";

export default function RegisterScreen() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const setSession = useAuth((s) => s.setSession);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const tokens = await authApi.register({
        email: email.trim().toLowerCase(),
        password,
        name: name.trim() || undefined,
        phone: phone.trim() || undefined,
      });
      const pair = { access: tokens.access_token, refresh: tokens.refresh_token };
      useAuth.setState({ tokens: pair });
      const me = await authApi.me();
      await setSession(pair, me);
      try {
        await cartApi.merge();
      } catch {
        /* non-fatal: merge retries on next cart write */
      }
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      router.back();
    } catch (e) {
      const msg =
        e instanceof ApiError && e.status === 409
          ? "An account with this email already exists."
          : "Couldn't create your account.";
      setErr(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.form}>
        <Field label="Name" value={name} onChange={setName} />
        <Field label="Email" value={email} onChange={setEmail} type="email" autoCap="none" />
        <Field label="Phone" value={phone} onChange={setPhone} type="phone" />
        <Field label="Password" value={password} onChange={setPassword} secure />
        {err && <Text style={styles.err}>{err}</Text>}
        <Button
          label="Create account"
          onPress={submit}
          loading={busy}
          disabled={!email || password.length < 8}
        />
        <Pressable onPress={() => router.replace("/(auth)/login")} style={styles.linkRow}>
          <Text style={styles.link}>Already have an account? Sign in</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.md, marginTop: space.md },
  err: { color: colors.danger },
  linkRow: { alignItems: "center", marginTop: space.sm },
  link: { color: colors.primary, fontWeight: font.weight.medium },
});
