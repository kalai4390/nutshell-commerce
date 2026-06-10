import { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

// Reanimated 4 entering animations don't fire under react-native-web, which would
// leave the content stuck at opacity 0. Skip them on web; keep them on native.
const isWeb = Platform.OS === "web";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { catalogApi, type Variant } from "../../src/api/catalog";
import { cartApi } from "../../src/api/cart";
import { Button } from "../../src/components/Button";
import { Price } from "../../src/components/Price";
import { ErrorBlock, FullPageLoader } from "../../src/components/States";
import { colors, font, radii, shadow, space, type } from "../../src/theme";

export default function ProductScreen() {
  const insets = useSafeAreaInsets();
  const { sku } = useLocalSearchParams<{ sku: string }>();
  const qc = useQueryClient();
  const [variantId, setVariantId] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["product", sku],
    queryFn: () => catalogApi.get(sku!),
    enabled: !!sku,
  });

  const selected = useMemo<Variant | null>(() => {
    if (!data) return null;
    return data.variants.find((v) => v.id === variantId) ?? data.variants[0] ?? null;
  }, [data, variantId]);

  const add = useMutation({
    mutationFn: () => cartApi.addItem(selected!.id, 1),
    onSuccess: (cart) => {
      qc.setQueryData(["cart"], cart);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    },
  });

  if (isLoading) return <FullPageLoader />;
  if (error || !data) return <ErrorBlock message="Couldn't load this product." />;

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: 140 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroWrap}>
          {data.image_url ? (
            <Image source={{ uri: data.image_url }} style={styles.image} contentFit="cover" transition={300} />
          ) : (
            <View style={[styles.image, { backgroundColor: colors.card }]} />
          )}
          <LinearGradient
            colors={["rgba(247,241,232,0)", colors.bg]}
            style={styles.heroFade}
          />
          <Pressable
            onPress={() => router.back()}
            style={[styles.backBtn, { top: insets.top + 8 }]}
            hitSlop={10}
          >
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </Pressable>
        </View>

        <Animated.View entering={isWeb ? undefined : FadeInDown.duration(320)} style={styles.content}>
          <View style={styles.gradeBadge}>
            <Ionicons name="leaf" size={12} color={colors.primary} />
            <Text style={styles.gradeText}>{data.grade}</Text>
          </View>
          <Text style={styles.name}>{data.name}</Text>
          <Text style={styles.desc}>{data.description}</Text>

          <Text style={styles.section}>Pack size</Text>
          <View style={styles.variantRow}>
            {data.variants.map((v) => {
              const active = (selected?.id ?? data.variants[0]?.id) === v.id;
              const out = v.stock_qty <= 0;
              return (
                <Pressable
                  key={v.id}
                  onPress={() => {
                    if (!out) {
                      Haptics.selectionAsync().catch(() => {});
                      setVariantId(v.id);
                    }
                  }}
                  style={[
                    styles.variant,
                    active && styles.variantActive,
                    out && styles.variantOut,
                  ]}
                >
                  <Text style={[styles.variantSize, active && styles.variantTextActive]}>
                    {v.pack_size_g} g
                  </Text>
                  <Text style={[styles.variantPrice, active && styles.variantTextActive]}>
                    ₹{Number(v.price_inr).toFixed(0)}
                  </Text>
                  {out ? <Text style={styles.variantOutLabel}>Out</Text> : null}
                </Pressable>
              );
            })}
          </View>

          <View style={styles.featuresGrid}>
            <Feature icon="leaf-outline" title="Farm fresh" subtitle="Direct from growers" />
            <Feature icon="shield-checkmark-outline" title="Quality assured" subtitle="Hand-sorted grades" />
            <Feature icon="cube-outline" title="Vacuum sealed" subtitle="Stays crunchy longer" />
            <Feature icon="rocket-outline" title="Quick ship" subtitle="2-4 day delivery" />
          </View>
        </Animated.View>
      </ScrollView>

      {selected && (
        <Animated.View entering={isWeb ? undefined : FadeIn.duration(220)} style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          <View style={{ flex: 0 }}>
            <Text style={styles.footerLabel}>Total</Text>
            <Price value={selected.price_inr} size={22} />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label={added ? "Added to cart" : add.isPending ? "Adding…" : "Add to cart"}
              icon={added ? "checkmark-circle" : "bag-add-outline"}
              loading={add.isPending}
              disabled={selected.stock_qty <= 0}
              size="lg"
              onPress={() => add.mutate()}
            />
          </View>
        </Animated.View>
      )}
    </View>
  );
}

function Feature({
  icon,
  title,
  subtitle,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.feature}>
      <View style={styles.featureIcon}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureSubtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  body: {},
  heroWrap: { position: "relative" },
  image: { width: "100%", aspectRatio: 1, backgroundColor: colors.card },
  heroFade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 60 },
  backBtn: {
    position: "absolute",
    left: space.md,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,253,249,0.92)",
    alignItems: "center",
    justifyContent: "center",
    ...shadow.sm,
  },
  content: { padding: space.lg, gap: space.sm, marginTop: -8 },
  gradeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.primarySoft,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  gradeText: { color: colors.primary, ...type.micro },
  name: { color: colors.text, ...type.h1, marginTop: 4 },
  desc: { color: colors.textMuted, ...type.body, marginTop: space.xs },
  section: { color: colors.text, ...type.h3, marginTop: space.lg },
  variantRow: { flexDirection: "row", gap: space.sm, flexWrap: "wrap", marginTop: space.sm },
  variant: {
    paddingHorizontal: space.md,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    alignItems: "center",
    minWidth: 96,
  },
  variantActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  variantOut: { opacity: 0.45 },
  variantSize: { color: colors.text, fontWeight: font.weight.bold, fontSize: 15 },
  variantPrice: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  variantOutLabel: { color: colors.danger, fontSize: 10, fontWeight: font.weight.bold, marginTop: 3, letterSpacing: 1 },
  variantTextActive: { color: colors.primaryFg },
  featuresGrid: {
    marginTop: space.xl,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.md,
  },
  feature: {
    flexBasis: "47%",
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    backgroundColor: colors.surface,
    padding: space.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  featureIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  featureTitle: { color: colors.text, fontWeight: font.weight.semibold, fontSize: 13 },
  featureSubtitle: { color: colors.textMuted, fontSize: 11, marginTop: 1 },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    ...shadow.lg,
  },
  footerLabel: { color: colors.textMuted, ...type.micro, marginBottom: 2 },
});
