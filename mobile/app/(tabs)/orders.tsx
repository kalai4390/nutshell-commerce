import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ordersApi } from "../../src/api/orders";
import { Screen } from "../../src/components/Screen";
import { Price } from "../../src/components/Price";
import { Button } from "../../src/components/Button";
import { EmptyBlock, ErrorBlock, FullPageLoader } from "../../src/components/States";
import { colors, font, radii, space } from "../../src/theme";
import { useAuth } from "../../src/auth/store";

export default function OrdersScreen() {
  const user = useAuth((s) => s.user);
  const { data, isLoading, error } = useQuery({
    queryKey: ["orders"],
    queryFn: ordersApi.list,
    enabled: !!user,
  });

  if (!user) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text style={styles.muted}>Sign in to see your orders.</Text>
          <Button label="Sign in" onPress={() => router.push("/(auth)/login")} />
        </View>
      </Screen>
    );
  }
  if (isLoading) return <FullPageLoader />;
  if (error) return <ErrorBlock message="Couldn't load your orders." />;

  return (
    <Screen padded={false}>
      <FlatList
        data={data ?? []}
        keyExtractor={(o) => o.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyBlock message="No orders yet." />}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: "/orders/[id]", params: { id: item.id } })}
            style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
          >
            <View style={styles.headerRow}>
              <Text style={styles.id}>#{item.id.slice(0, 8).toUpperCase()}</Text>
              <Text style={styles.status}>{item.status.replace(/_/g, " ").toLowerCase()}</Text>
            </View>
            <Text style={styles.summary}>
              {item.items.length} item{item.items.length === 1 ? "" : "s"}
            </Text>
            <View style={styles.footerRow}>
              <Text style={styles.date}>{new Date(item.created_at).toLocaleDateString()}</Text>
              <Price value={item.total_inr} />
            </View>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, gap: space.md },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md },
  muted: { color: colors.textMuted },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: space.lg,
    gap: 6,
  },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  id: { color: colors.text, fontWeight: font.weight.bold, letterSpacing: 1 },
  status: {
    color: colors.primary,
    textTransform: "capitalize",
    fontWeight: font.weight.medium,
    fontSize: 12,
  },
  summary: { color: colors.textMuted, fontSize: 13 },
  footerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  date: { color: colors.textMuted, fontSize: 12 },
});
