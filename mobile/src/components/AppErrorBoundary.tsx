import { Component, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radii, space, type } from "../theme";

type Props = {
  /** Optional reset callback (wired by Expo Router's ErrorBoundary export). */
  retry?: () => void | Promise<void>;
  error?: Error;
  children?: ReactNode;
};

type State = { error: Error | null };

/**
 * App-wide error boundary. Catches render-time crashes so production users see a
 * friendly recovery screen instead of a blank white screen or a native crash.
 *
 * Usable two ways:
 *   1. As Expo Router's `ErrorBoundary` export (receives `error` + `retry` props).
 *   2. Wrapped around any subtree as a normal boundary (uses `children`).
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: this.props.error ?? null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    // Hook for Sentry/analytics once wired (see SENTRY_DSN in config.ts).
    if (__DEV__) console.error("[AppErrorBoundary]", error);
  }

  handleRetry = () => {
    this.setState({ error: null });
    void this.props.retry?.();
  };

  render() {
    const error = this.props.error ?? this.state.error;
    if (!error) return this.props.children ?? null;

    return (
      <View style={styles.wrap}>
        <View style={styles.bubble}>
          <Ionicons name="alert-circle-outline" size={32} color={colors.danger} />
        </View>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.sub}>
          The app hit an unexpected snag. You can try again — your cart and sign-in are safe.
        </Text>
        {__DEV__ ? <Text style={styles.detail}>{error.message}</Text> : null}
        <Pressable style={styles.btn} onPress={this.handleRetry} accessibilityRole="button">
          <Ionicons name="refresh" size={18} color={colors.primaryFg} />
          <Text style={styles.btnLabel}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
    padding: space.xl,
    gap: space.md,
  },
  bubble: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#fbe4e4",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: space.xs,
  },
  title: { ...type.h2, color: colors.text },
  sub: { ...type.body, color: colors.textMuted, textAlign: "center", maxWidth: 300 },
  detail: { ...type.caption, color: colors.danger, textAlign: "center", maxWidth: 320 },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    backgroundColor: colors.primary,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    borderRadius: radii.pill,
    marginTop: space.sm,
  },
  btnLabel: { ...type.bodyStrong, color: colors.primaryFg },
});
