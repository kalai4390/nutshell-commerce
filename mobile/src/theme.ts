/**
 * Design tokens for Nutshell mobile. Keeps the warm cashew palette
 * and adds typography/elevation primitives for a modern, tactile feel.
 */
import { Platform } from "react-native";

export const colors = {
  bg: "#f7f1e8",
  surface: "#ffffff",
  surfaceAlt: "#fffaf2",
  card: "#fbf6ee",
  border: "#ece1cc",
  borderStrong: "#d8c8a8",
  text: "#1f1b16",
  textMuted: "#8a7e6b",
  textSubtle: "#b7ab95",
  primary: "#8b5e2b",
  primaryFg: "#fffdf9",
  primarySoft: "#f3e7d3",
  accent: "#c98a3b",
  accentSoft: "#fcecd0",
  danger: "#b34a4a",
  success: "#3d7a4d",
  successSoft: "#e3f0e6",
  overlay: "rgba(31,27,22,0.55)",
} as const;

export const radii = { sm: 8, md: 12, lg: 18, xl: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, "2xl": 32, "3xl": 48 } as const;

export const type = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: "700" as const, letterSpacing: -0.5 },
  h1: { fontSize: 24, lineHeight: 30, fontWeight: "700" as const, letterSpacing: -0.3 },
  h2: { fontSize: 20, lineHeight: 26, fontWeight: "700" as const },
  h3: { fontSize: 17, lineHeight: 22, fontWeight: "600" as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: "400" as const },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: "600" as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: "400" as const },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: "600" as const, letterSpacing: 1.2, textTransform: "uppercase" as const },
};

export const font = {
  display: "System",
  body: "System",
  weight: { regular: "400" as const, medium: "500" as const, semibold: "600" as const, bold: "700" as const },
} as const;

export const shadow = {
  sm: Platform.select({
    web: { boxShadow: "0 1px 3px rgba(59,42,20,0.06)" },
    default: {
      shadowColor: "#3b2a14",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 3,
      elevation: 1,
    },
  }),
  md: Platform.select({
    web: { boxShadow: "0 4px 12px rgba(59,42,20,0.08)" },
    default: {
      shadowColor: "#3b2a14",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
      elevation: 3,
    },
  }),
  lg: Platform.select({
    web: { boxShadow: "0 10px 24px rgba(59,42,20,0.12)" },
    default: {
      shadowColor: "#3b2a14",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.12,
      shadowRadius: 24,
      elevation: 8,
    },
  }),
} as const;
