import { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Screen } from "../src/components/Screen";
import { Button } from "../src/components/Button";
import { Price } from "../src/components/Price";
import { ErrorBlock, FullPageLoader } from "../src/components/States";
import { Field } from "./(auth)/login";
import { cartApi } from "../src/api/cart";
import { ordersApi, type CheckoutInput } from "../src/api/orders";
import { colors, font, space } from "../src/theme";

export default function CheckoutScreen() {
  const qc = useQueryClient();
  const { data: cart, isLoading, error } = useQuery({
    queryKey: ["cart"],
    queryFn: cartApi.get,
  });

  const [form, setForm] = useState<CheckoutInput>({
    full_name: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
  });

  const checkout = useMutation({
    mutationFn: () => ordersApi.checkout(form),
    onSuccess: async (res) => {
      // Mock-pay flow: ask the dev endpoint to mark the order paid.
      try {
        await ordersApi.simulatePaid(res.payment_intent_id);
      } catch {
        /* live payments would webhook this */
      }
      await qc.invalidateQueries({ queryKey: ["cart"] });
      await qc.invalidateQueries({ queryKey: ["orders"] });
      router.replace({ pathname: "/orders/[id]", params: { id: res.order_id } });
    },
    onError: () => Alert.alert("Checkout failed", "Please try again."),
  });

  if (isLoading) return <FullPageLoader />;
  if (error || !cart) return <ErrorBlock message="Couldn't load your cart." />;

  const canSubmit =
    form.full_name && form.phone && form.line1 && form.city && form.state && form.pincode;

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.section}>Delivery address</Text>
        <View style={styles.form}>
          <Field
            label="Full name"
            value={form.full_name}
            onChange={(v) => setForm({ ...form, full_name: v })}
          />
          <Field
            label="Phone"
            value={form.phone}
            onChange={(v) => setForm({ ...form, phone: v })}
            type="phone"
          />
          <Field
            label="Address line 1"
            value={form.line1}
            onChange={(v) => setForm({ ...form, line1: v })}
          />
          <Field
            label="Address line 2 (optional)"
            value={form.line2 ?? ""}
            onChange={(v) => setForm({ ...form, line2: v })}
          />
          <Field label="City" value={form.city} onChange={(v) => setForm({ ...form, city: v })} />
          <Field
            label="State"
            value={form.state}
            onChange={(v) => setForm({ ...form, state: v })}
          />
          <Field
            label="Pincode"
            value={form.pincode}
            onChange={(v) => setForm({ ...form, pincode: v })}
          />
        </View>

        <Text style={styles.section}>Order summary</Text>
        <View style={styles.summary}>
          <Row label="Subtotal" value={cart.subtotal_inr} />
          <Row label="Shipping" value={cart.shipping_inr} />
          <Row label="Tax" value={cart.tax_inr} />
          <View style={styles.divider} />
          <Row label="Total" value={cart.total_inr} bold />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label="Place order (mock payment)"
          onPress={() => checkout.mutate()}
          loading={checkout.isPending}
          disabled={!canSubmit}
        />
      </View>
    </Screen>
  );
}

function Row({ label, value, bold }: { label: string; value: string | number; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, bold && styles.rowBold]}>{label}</Text>
      <Price value={value} size={bold ? 18 : 14} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.lg, gap: space.md, paddingBottom: space.xl },
  section: {
    color: colors.textMuted,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginTop: space.md,
  },
  form: { gap: space.sm },
  summary: { gap: 6, backgroundColor: colors.card, padding: space.md, borderRadius: 12 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rowLabel: { color: colors.text, fontSize: 14 },
  rowBold: { fontWeight: font.weight.bold },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  footer: {
    padding: space.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
});
