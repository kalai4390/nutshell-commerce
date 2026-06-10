import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { colors, font, radii, shadow, space } from "../theme";

type Variant = "primary" | "ghost" | "secondary" | "danger";

type Props = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  haptic?: boolean;
  size?: "md" | "lg";
};

const APressable = Animated.createAnimatedComponent(Pressable);

export function Button({
  label,
  onPress,
  disabled,
  loading,
  variant = "primary",
  icon,
  haptic = true,
  size = "md",
}: Props) {
  const inactive = disabled || loading;
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePress = () => {
    if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress?.();
  };

  const labelColor =
    variant === "ghost" ? colors.text :
    variant === "secondary" ? colors.primary :
    colors.primaryFg;

  return (
    <APressable
      onPress={inactive ? undefined : handlePress}
      onPressIn={() => (scale.value = withSpring(0.97, { damping: 18, stiffness: 280 }))}
      onPressOut={() => (scale.value = withSpring(1, { damping: 14, stiffness: 240 }))}
      style={[
        styles.base,
        size === "lg" && styles.sizeLg,
        styles[variant],
        variant === "primary" && !inactive && shadow.sm,
        inactive && styles.disabled,
        animStyle,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <View style={styles.row}>
          {icon ? <Ionicons name={icon} size={18} color={labelColor} /> : null}
          <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
        </View>
      )}
    </APressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    paddingHorizontal: space.lg,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  sizeLg: { minHeight: 56, paddingHorizontal: space.xl },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.primarySoft },
  ghost: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.border },
  danger: { backgroundColor: colors.danger },
  disabled: { opacity: 0.5 },
  label: { fontWeight: font.weight.semibold, fontSize: 15, letterSpacing: 0.2 },
});
