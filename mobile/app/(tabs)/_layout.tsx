import { Tabs } from "expo-router";
import { Platform, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { colors, shadow } from "../../src/theme";

type IconName = keyof typeof Ionicons.glyphMap;

const tabIcon =
  (name: IconName, focusedName?: IconName) =>
  (props: { color: string; size: number; focused: boolean }) => (
    <Ionicons
      name={props.focused && focusedName ? focusedName : name}
      size={props.size + 2}
      color={props.color}
    />
  );

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarStyle: [
          styles.tabBar,
          shadow.md,
          Platform.OS === "android" ? styles.tabBarAndroid : null,
        ],
        tabBarLabelStyle: styles.tabLabel,
        tabBarItemStyle: { paddingVertical: 4 },
        headerStyle: { backgroundColor: colors.bg, shadowOpacity: 0, borderBottomWidth: 0, elevation: 0 },
        headerTitleStyle: { color: colors.text, fontWeight: "700" },
        headerShadowVisible: false,
      }}
      screenListeners={{
        tabPress: () => {
          Haptics.selectionAsync().catch(() => {});
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Shop", tabBarIcon: tabIcon("storefront-outline", "storefront"), headerShown: false }}
      />
      <Tabs.Screen
        name="cart"
        options={{ title: "Cart", tabBarIcon: tabIcon("bag-handle-outline", "bag-handle") }}
      />
      <Tabs.Screen
        name="orders"
        options={{ title: "Orders", tabBarIcon: tabIcon("cube-outline", "cube") }}
      />
      <Tabs.Screen
        name="chat"
        options={{ title: "Ask", tabBarIcon: tabIcon("chatbubble-ellipses-outline", "chatbubble-ellipses") }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: "Profile", tabBarIcon: tabIcon("person-circle-outline", "person-circle") }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: "transparent",
    borderTopWidth: 0,
    height: 64,
    paddingBottom: 8,
    paddingTop: 6,
  },
  tabBarAndroid: { elevation: 8 },
  tabLabel: { fontSize: 11, fontWeight: "600", marginTop: 2 },
});
