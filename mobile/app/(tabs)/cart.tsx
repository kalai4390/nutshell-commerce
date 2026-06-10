import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { cartApi, type CartLine } from "../../src/api/cart";
import { Screen } from "../../src/components/Screen";
import { Button } from "../../src/components/Button";
import { Price } from "../../src/components/Price";
import { EmptyBlock, ErrorBlock, FullPageLoader } from "../../src/components/States";
import { colors, font, radii, shadow, space, type } from "../../src/theme";
import { useAuth } from "../../src/auth/store";

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const user = useAuth((s) => s.user);
  const { data, isLoading, error } = useQuery({ queryKey: ["cart"], queryFn: cartApi.get });

  const remove = useMutation({
    mutationFn: (variant_id: string) => cartApi.removeItem(variant_id),
    onSuccess: (cart) => qc.setQueryData(["cart"], cart),
  });

  const update = useMutation({
    mutationFn: (vars: { variant_id: string; qty: number }) =>
      cartApi.setQty(vars.variant_id, vars.qty),
    onSuccess: (cart) => qc.setQueryData(["cart"], cart),
  });

  if (isLoading) return <FullPageLoader />;
  if (error) return <ErrorBlock message="Couldn't load your cart." />;

  const items = data?.items ?? [];
  const isEmpty = items.length === 0;
  const itemCount = items.reduce((n, i) => n + i.qty, 0);

  const bump = (item: CartLine, delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    const next = item.qty + delta;
    if (next <= 0) remove.mutate(item.variant_id);
    else update.mutate({ variant_id: item.variant_id, qty: next });
  };

  if (isEmpty) {
    return (
      <Screen padded={false}>
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIcon}>
            <Ionicons name="bag-handle-outline" size={40} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>Your cart is quiet.</Text>
          <Text style={styles.emptySub}>Add some fresh cashews to get rolling.</Text>
          <View style={{ height: space.lg }} />
          <Button label="Browse shop" icon="storefront-outline" onPress={() => router.push("/(tabs)")} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <FlatList<CartLine>
        data={items}
        keyExtractor={(l) => l.variant_id}
        contentContainerStyle={[styles.list, { paddingBottom: 160 + insets.bottom }]}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Your bag</Text>
            <Text style={styles.headerCount}>{itemCount} {itemCount === 1 ? "item" : "items"}</Text>
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
        renderItem={({ item }) => (
          <View style={[styles.row, shadow.sm]}>
            <View style={styles.thumb}>
              <Ionicons name="leaf" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>{item.product_name}</Text>
              <Text style={styles.meta}>{item.pack_size_g} g pack</Text>
              <View style={styles.qtyRow}>
                <View style={styles.stepper}>
                  <Pressable onPress={() => bump(item, -1)} style={styles.stepBtn} hitSlop={8}>
                    <Ionicons name={item.qty > 1 ? "remove" : "trash-outline"} size={16} color={colors.text} />
                  </Pressable>
                  <Text style={styles.qty}>{item.qty}</Text>
                  <Pressable onPress={() => bump(item, 1)} style={styles.stepBtn} hitSlop={8}>
                    <Ionicons name="add" size={16} color={colors.text} />
                  </Pressable>
                </View>
                <View style={{ flex: 1 }} />
                <Price value={item.line_total_inr} size={15} />
              </View>
            </View>
          </View>
        )}
      />
      {data && (
        <View style={[styles.footer, shadow.lg, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.summary}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Price value={data.total_inr} size={22} />
          </View>
          <Button
            label={user ? "Checkout" : "Sign in to checkout"}
            icon={user ? "arrow-forward" : "log-in-outline"}
            size="lg"
            onPress={() => (user ? router.push("/checkout") : router.push("/(auth)/login"))}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, gap: space.md },
  header: { marginBottom: space.md },
  headerTitle: { color: colors.text, ...type.h1 },
  headerCount: { color: colors.textMuted, ...type.caption, marginTop: 2 },
  row: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    padding: space.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    gap: space.md,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { color: colors.text, fontWeight: font.weight.semibold, fontSize: 15 },
  meta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  qtyRow: { flexDirection: "row", alignItems: "center", marginTop: space.sm, gap: space.md },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bg,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 4,
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  qty: { color: colors.text, fontWeight: font.weight.bold, minWidth: 22, textAlign: "center", fontSize: 14 },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: space.md,
  },
  summary: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  summaryLabel: { color: colors.textMuted, ...type.micro },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.xl, gap: 8 },
  emptyIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: space.md,
  },
  emptyTitle: { color: colors.text, ...type.h2 },
  emptySub: { color: colors.textMuted, ...type.body, textAlign: "center" },
});
