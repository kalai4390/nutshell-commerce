import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, space, type } from "../theme";

export function FullPageLoader({ message }: { message?: string }) {
  return (
    <View style={styles.wrap}>
      <ActivityIndicator color={colors.primary} size="large" />
      {message ? <Text style={styles.msg}>{message}</Text> : null}
    </View>
  );
}

export function ErrorBlock({ message }: { message: string }) {
  return (
    <View style={styles.wrap}>
      <View style={[styles.iconBubble, { backgroundColor: "#fbe4e4" }]}>
        <Ionicons name="cloud-offline-outline" size={28} color={colors.danger} />
      </View>
      <Text style={styles.err}>{message}</Text>
    </View>
  );
}

export function EmptyBlock({ message, icon = "leaf-outline" }: { message: string; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.iconBubble}>
        <Ionicons name={icon} size={28} color={colors.primary} />
      </View>
      <Text style={styles.empty}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.xl, gap: 14 },
  iconBubble: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  msg: { color: colors.textMuted, ...type.body },
  err: { color: colors.danger, textAlign: "center", ...type.body },
  empty: { color: colors.textMuted, textAlign: "center", ...type.body },
});
