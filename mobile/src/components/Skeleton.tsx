import { useEffect } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { colors, radii, space } from "../theme";

export function Skeleton({ style }: { style?: ViewStyle | ViewStyle[] }) {
  const opacity = useSharedValue(0.5);
  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [opacity]);

  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.base, style, animStyle]} />;
}

export function ProductCardSkeleton() {
  return (
    <View style={skel.card}>
      <Skeleton style={skel.image} />
      <View style={{ padding: space.md, gap: 6 }}>
        <Skeleton style={{ height: 10, width: "40%", borderRadius: radii.sm }} />
        <Skeleton style={{ height: 14, width: "85%", borderRadius: radii.sm }} />
        <Skeleton style={{ height: 14, width: "55%", borderRadius: radii.sm, marginTop: 6 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.border,
    borderRadius: radii.sm,
  },
});

const skel = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  image: { width: "100%", aspectRatio: 1, borderRadius: 0 },
});
