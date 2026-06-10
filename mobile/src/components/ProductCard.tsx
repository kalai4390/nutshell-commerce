import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { Product } from "../api/catalog";
import { colors, font, radii, shadow, space } from "../theme";
import { Price } from "./Price";

const APressable = Animated.createAnimatedComponent(Pressable);
const isWeb = Platform.OS === "web";

export function ProductCard({ product }: { product: Product }) {
  const router = useRouter();
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const cheapest = [...product.variants].sort(
    (a, b) => Number(a.price_inr) - Number(b.price_inr),
  )[0];
  const inStock = product.variants.some((v) => v.stock_qty > 0);

  const goToProduct = () =>
    router.push({ pathname: "/product/[sku]", params: { sku: product.sku } });

  const body = (
    <>
      <View style={styles.imageWrap}>
        {product.image_url ? (
          <Image source={{ uri: product.image_url }} style={styles.image} contentFit="cover" transition={250} />
        ) : (
          <View style={[styles.image, styles.imagePlaceholder]}>
            <Ionicons name="image-outline" size={28} color={colors.textSubtle} />
          </View>
        )}
        {!inStock && (
          <View style={styles.outOfStock}>
            <Text style={styles.outOfStockText}>Sold out</Text>
          </View>
        )}
        <View style={styles.grade}>
          <Text style={styles.gradeText}>{product.grade}</Text>
        </View>
      </View>
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>
        {cheapest && (
          <View style={styles.priceRow}>
            <Price value={cheapest.price_inr} size={16} />
            <Text style={styles.from}>· {cheapest.pack_size_g}g</Text>
          </View>
        )}
      </View>
    </>
  );

  // expo-router's <Link> renders a DOM <a> on web, and react-native-web 0.21 +
  // React 19 mis-handle RN style arrays on that anchor. Navigating imperatively
  // with a plain Pressable avoids the anchor entirely and works on every platform.
  return isWeb ? (
    <Pressable style={[styles.card, shadow.sm]} onPress={goToProduct}>
      {body}
    </Pressable>
  ) : (
    <APressable
      onPress={goToProduct}
      onPressIn={() => (scale.value = withSpring(0.97, { damping: 18, stiffness: 280 }))}
      onPressOut={() => (scale.value = withSpring(1, { damping: 14, stiffness: 240 }))}
      style={[styles.card, shadow.sm, animStyle]}
    >
      {body}
    </APressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  imageWrap: { position: "relative" },
  image: { width: "100%", aspectRatio: 1, backgroundColor: colors.card },
  imagePlaceholder: { alignItems: "center", justifyContent: "center" },
  grade: {
    position: "absolute",
    top: space.sm,
    left: space.sm,
    backgroundColor: colors.overlay,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  gradeText: {
    color: colors.primaryFg,
    fontSize: 10,
    fontWeight: font.weight.bold,
    letterSpacing: 1,
  },
  outOfStock: {
    position: "absolute",
    inset: 0,
    backgroundColor: "rgba(255,255,255,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  outOfStockText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: font.weight.bold,
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  body: { padding: space.md, gap: 4 },
  name: { color: colors.text, fontSize: 14, fontWeight: font.weight.semibold, lineHeight: 18 },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 4, marginTop: 4 },
  from: { color: colors.textMuted, fontSize: 12 },
});
