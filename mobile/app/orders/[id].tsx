import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Screen } from "../../src/components/Screen";
import { Price } from "../../src/components/Price";
import { ErrorBlock, FullPageLoader } from "../../src/components/States";
import { ordersApi } from "../../src/api/orders";
import { colors, font, radii, space } from "../../src/theme";

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, error } = useQuery({
    queryKey: ["order", id],
    queryFn: () => ordersApi.get(id!),
    enabled: !!id,
    refetchInterval: 15_000,
  });

  if (isLoading) return <FullPageLoader />;
  if (error || !data) return <ErrorBlock message="Couldn't load this order." />;

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.card}>
          <Text style={styles.label}>Order</Text>
          <Text style={styles.title}>#{data.id.slice(0, 8).toUpperCase()}</Text>
          <Text style={styles.status}>{data.status.replace(/_/g, " ").toLowerCase()}</Text>
        </View>

        <Text style={styles.section}>Items</Text>
        <View style={styles.items}>
          {data.items.map((it) => (
            <View key={it.id} style={styles.itemRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{it.name_snapshot}</Text>
                <Text style={styles.itemMeta}>
                  {it.pack_size_g} g · qty {it.qty}
                </Text>
              </View>
              <Price value={Number(it.unit_price_inr) * it.qty} />
            </View>
          ))}
        </View>

        <Text style={styles.section}>Totals</Text>
        <View style={styles.summary}>
          <Row label="Subtotal" value={data.subtotal_inr} />
          <Row label="Shipping" value={data.shipping_inr} />
          <Row label="Tax" value={data.tax_inr} />
          <View style={styles.divider} />
          <Row label="Total" value={data.total_inr} bold />
        </View>

        {data.shipment ? (
          <>
            <Text style={styles.section}>Tracking</Text>
            <View style={styles.summary}>
              <Text style={styles.awb}>AWB · {data.shipment.awb}</Text>
              {data.shipment.events.map((e, i) => (
                <View key={i} style={styles.event}>
                  <Text style={styles.eventStatus}>
                    {e.status.replace(/_/g, " ").toLowerCase()}
                  </Text>
                  <Text style={styles.eventNote}>{e.note}</Text>
                  <Text style={styles.eventTime}>
                    {new Date(e.occurred_at).toLocaleString()}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : (
          <Text style={styles.muted}>Tracking will appear once your order is dispatched.</Text>
        )}
      </ScrollView>
    </Screen>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, bold && styles.rowBold]}>{label}</Text>
      <Price value={value} size={bold ? 18 : 14} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.lg, gap: space.md, paddingBottom: space.xl },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: space.lg,
    gap: 4,
  },
  label: { color: colors.textMuted, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  title: { color: colors.text, fontSize: 22, fontWeight: font.weight.bold },
  status: { color: colors.primary, textTransform: "capitalize", fontWeight: font.weight.medium },
  section: {
    color: colors.textMuted,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginTop: space.md,
  },
  items: { gap: space.sm, backgroundColor: colors.card, padding: space.md, borderRadius: 12 },
  itemRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  itemName: { color: colors.text, fontWeight: font.weight.semibold },
  itemMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  summary: { gap: 6, backgroundColor: colors.card, padding: space.md, borderRadius: 12 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rowLabel: { color: colors.text, fontSize: 14 },
  rowBold: { fontWeight: font.weight.bold },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  awb: { color: colors.text, fontWeight: font.weight.semibold },
  event: {
    paddingVertical: space.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  eventStatus: { color: colors.text, fontWeight: font.weight.medium, textTransform: "capitalize" },
  eventNote: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  eventTime: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  muted: { color: colors.textMuted, marginTop: space.sm },
});
