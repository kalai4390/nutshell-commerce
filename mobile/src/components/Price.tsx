import { Text } from "react-native";
import { colors, font } from "../theme";

/** ₹-formatted price. Handles `"450.00"` strings from the API. */
export function Price({ value, size = 16 }: { value: string | number; size?: number }) {
  const n = typeof value === "string" ? Number(value) : value;
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(n) ? n : 0);
  return (
    <Text style={{ color: colors.text, fontSize: size, fontWeight: font.weight.semibold }}>
      {formatted}
    </Text>
  );
}
