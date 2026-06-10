import { StyleSheet, View } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import type { PropsWithChildren } from "react";
import { colors, space } from "../theme";

type Props = PropsWithChildren<{
  padded?: boolean;
  edges?: readonly Edge[];
  background?: string;
}>;

/** Standard screen wrapper: safe area + brand background + optional inner padding. */
export function Screen({ children, padded = true, edges = ["top", "left", "right"], background }: Props) {
  return (
    <SafeAreaView edges={edges} style={[styles.safe, background ? { backgroundColor: background } : null]}>
      <View style={[styles.inner, padded && styles.padded]}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  inner: { flex: 1 },
  padded: { paddingHorizontal: space.lg, paddingVertical: space.md },
});
