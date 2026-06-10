import { useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { catalogApi, type Product } from "../../src/api/catalog";
import { ProductCard } from "../../src/components/ProductCard";
import { Chip } from "../../src/components/Chip";
import { ProductCardSkeleton } from "../../src/components/Skeleton";
import { EmptyBlock, ErrorBlock } from "../../src/components/States";
import { useAuth } from "../../src/auth/store";
import { colors, font, radii, space, type } from "../../src/theme";

const ALL = "All";

export default function CatalogScreen() {
  const insets = useSafeAreaInsets();
  const user = useAuth((s) => s.user);
  const [active, setActive] = useState<string>(ALL);
  const [search, setSearch] = useState<string>("");

  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ["catalog"],
    queryFn: catalogApi.list,
  });

  const grades = useMemo(() => {
    const set = new Set<string>();
    (data ?? []).forEach((p) => set.add(p.grade));
    return [ALL, ...Array.from(set)];
  }, [data]);

  const filtered = useMemo<Product[]>(() => {
    const base = (data ?? []).filter((p) => active === ALL || p.grade === active);
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) => p.name.toLowerCase().includes(q) || p.grade.toLowerCase().includes(q),
    );
  }, [data, active, search]);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  }, []);

  const header = (
    <View style={{ paddingTop: insets.top + space.sm }}>
      <View style={styles.greetRow}>
        <View>
          <Text style={styles.greet}>{greeting}{user?.name ? `, ${user.name.split(" ")[0]}` : ""}{!user ? " 👋" : ""}</Text>
          <Text style={styles.title}>Fresh cashews,{"\n"}straight from the farm.</Text>
        </View>
        <View style={styles.avatar}>
          <Ionicons name="leaf" size={22} color={colors.primary} />
        </View>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <Pressable style={styles.searchTextWrap} onPress={() => {}}>
          <Text style={styles.searchPlaceholder}>{search || "Search cashews…"}</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {grades.map((g) => (
          <Chip key={g} label={g} active={g === active} onPress={() => setActive(g)} />
        ))}
      </ScrollView>

      <Text style={styles.sectionLabel}>
        {active === ALL ? "All cashews" : active}
        <Text style={styles.sectionCount}>  · {filtered.length}</Text>
      </Text>
    </View>
  );

  if (error) return <ErrorBlock message="Couldn't reach the shop. Pull to retry." />;

  if (isLoading) {
    return (
      <View style={styles.bg}>
        {header}
        <View style={[styles.row, { paddingHorizontal: space.lg, gap: space.md }]}>
          <ProductCardSkeleton />
          <ProductCardSkeleton />
        </View>
        <View style={[styles.row, { paddingHorizontal: space.lg, gap: space.md, marginTop: space.md }]}>
          <ProductCardSkeleton />
          <ProductCardSkeleton />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.bg}>
      <FlatList
        data={filtered}
        keyExtractor={(p) => p.id}
        numColumns={2}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        columnWrapperStyle={styles.row}
        ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
        renderItem={({ item }) => (
          <View style={{ flex: 1 }}>
            <ProductCard product={item} />
          </View>
        )}
        ListEmptyComponent={<EmptyBlock message="Nothing matches that filter yet." icon="leaf-outline" />}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: colors.bg },
  list: { paddingHorizontal: space.lg, paddingBottom: space.xl, paddingTop: 0, gap: space.md },
  row: { gap: space.md },
  greetRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: space.lg,
    marginBottom: space.lg,
  },
  greet: { color: colors.textMuted, ...type.caption, marginBottom: 4 },
  title: { color: colors.text, ...type.display },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    backgroundColor: colors.surface,
    marginHorizontal: space.lg,
    paddingHorizontal: space.md,
    height: 46,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchTextWrap: { flex: 1 },
  searchPlaceholder: { color: colors.textMuted, fontSize: 14 },
  chipsRow: {
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
    gap: space.sm,
  },
  sectionLabel: {
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
    color: colors.text,
    ...type.h2,
  },
  sectionCount: { color: colors.textMuted, fontWeight: font.weight.regular, fontSize: 14 },
});
