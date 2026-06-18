import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator, RefreshControl, ScrollView } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { theme, CONTRACT_LABELS } from "@/src/theme";
import { api } from "@/src/api/client";
import { useAuth } from "@/src/context/auth";

interface Project {
  project_id: string;
  title: string;
  description: string;
  contract_type: string;
  amount_requested: number;
  amount_raised: number;
  category: string;
  hero_image_url?: string;
  owner_name?: string;
  interests_count: number;
}

const FILTERS: { id: string | null; label: string }[] = [
  { id: null, label: "All" },
  { id: "mudarabah", label: "Mudarabah" },
  { id: "musharakah", label: "Musharakah" },
  { id: "murabaha", label: "Murabaha" },
  { id: "qard_hasan", label: "Qard Hasan" },
];

export default function Marketplace() {
  const router = useRouter();
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const q = filter ? `?contract_type=${filter}` : "";
      const data = await api<Project[]>(`/projects${q}`);
      setProjects(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const renderItem = ({ item }: { item: Project }) => {
    const pct = item.amount_requested ? Math.min(100, (item.amount_raised / item.amount_requested) * 100) : 0;
    return (
      <Pressable
        testID={`project-card-${item.project_id}`}
        style={styles.card}
        onPress={() => router.push(`/project/${item.project_id}`)}
      >
        <Image source={{ uri: item.hero_image_url }} style={styles.cardImage} contentFit="cover" />
        <LinearGradient colors={["rgba(28,27,25,0)", "rgba(28,27,25,0.92)"]} style={StyleSheet.absoluteFillObject} />
        <View style={styles.cardBody}>
          <View style={styles.chipRow}>
            <View style={styles.contractChip}>
              <Text style={styles.contractChipText}>{CONTRACT_LABELS[item.contract_type]}</Text>
            </View>
            <View style={styles.categoryChip}>
              <Text style={styles.categoryChipText}>{item.category}</Text>
            </View>
          </View>
          <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
          <View style={styles.cardMeta}>
            <Text style={styles.cardAmount}>${item.amount_requested.toLocaleString()}</Text>
            <Text style={styles.cardMetaSep}>·</Text>
            <Text style={styles.cardMetaText}>{item.interests_count} interested</Text>
          </View>
          {pct > 0 ? (
            <View style={styles.progress}>
              <View style={[styles.progressBar, { width: `${pct}%` }]} />
            </View>
          ) : null}
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]} testID="marketplace-screen">
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>AMANAH INVEST</Text>
          <Text style={styles.title}>Discover</Text>
        </View>
        {user?.role === "entrepreneur" ? (
          <Pressable testID="new-project-btn" style={styles.fab} onPress={() => router.push("/project/new")}>
            <Feather name="plus" size={22} color={theme.colors.onBrandPrimary} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filterContent}
      >
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <Pressable
              key={f.label}
              testID={`filter-${f.id ?? "all"}`}
              onPress={() => setFilter(f.id)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator color={theme.colors.brand} />
        </View>
      ) : (
        <FlatList
          data={projects}
          keyExtractor={(i) => i.project_id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.lg, paddingBottom: theme.spacing.xxl }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); load(); }}
              tintColor={theme.colors.brand}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty} testID="marketplace-empty">
              <Image source={{ uri: "https://images.pexels.com/photos/7185818/pexels-photo-7185818.jpeg" }} style={styles.emptyImage} contentFit="cover" />
              <Text style={styles.emptyTitle}>No projects match your filter.</Text>
              <Text style={styles.emptyText}>Try changing the contract type to discover more opportunities.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  header: { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md, paddingBottom: theme.spacing.sm, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  kicker: { color: theme.colors.muted, fontSize: 11, letterSpacing: 3, fontWeight: "500" },
  title: { color: theme.colors.onSurface, fontSize: 36, fontFamily: theme.font.display },
  fab: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  filterRow: { maxHeight: 56, marginTop: theme.spacing.sm },
  filterContent: { paddingHorizontal: theme.spacing.lg, gap: theme.spacing.sm, alignItems: "center", height: 56 },
  filterChip: { flexShrink: 0, paddingHorizontal: 16, height: 36, alignItems: "center", justifyContent: "center", borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surfaceSecondary },
  filterChipActive: { backgroundColor: theme.colors.brand, borderColor: theme.colors.brand },
  filterChipText: { color: theme.colors.onSurface, fontSize: 13, fontWeight: "500" },
  filterChipTextActive: { color: theme.colors.onBrandPrimary },
  loaderWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  card: { height: 280, borderRadius: theme.radius.lg, overflow: "hidden", backgroundColor: theme.colors.surfaceTertiary },
  cardImage: { width: "100%", height: "100%" },
  cardBody: { position: "absolute", left: 0, right: 0, bottom: 0, padding: theme.spacing.lg, gap: theme.spacing.sm },
  chipRow: { flexDirection: "row", gap: theme.spacing.sm },
  contractChip: { backgroundColor: theme.colors.brandTertiary, paddingHorizontal: 10, paddingVertical: 5, borderRadius: theme.radius.pill },
  contractChipText: { color: theme.colors.onBrandTertiary, fontSize: 11, fontWeight: "500", letterSpacing: 0.5 },
  categoryChip: { backgroundColor: "rgba(253,251,247,0.18)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: theme.radius.pill },
  categoryChipText: { color: theme.colors.onSurfaceInverse, fontSize: 11, fontWeight: "500" },
  cardTitle: { color: theme.colors.onSurfaceInverse, fontSize: 22, fontFamily: theme.font.display, lineHeight: 26 },
  cardMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  cardAmount: { color: theme.colors.onSurfaceInverse, fontSize: 15, fontWeight: "500" },
  cardMetaSep: { color: "rgba(253,251,247,0.6)" },
  cardMetaText: { color: "rgba(253,251,247,0.75)", fontSize: 13 },
  progress: { height: 3, backgroundColor: "rgba(253,251,247,0.2)", borderRadius: 2, overflow: "hidden", marginTop: 4 },
  progressBar: { height: "100%", backgroundColor: theme.colors.brandTertiary },
  empty: { alignItems: "center", padding: theme.spacing.xxl, gap: theme.spacing.md },
  emptyImage: { width: 140, height: 140, borderRadius: theme.radius.lg },
  emptyTitle: { color: theme.colors.onSurface, fontSize: 18, fontFamily: theme.font.display, textAlign: "center" },
  emptyText: { color: theme.colors.muted, fontSize: 13, textAlign: "center", lineHeight: 18 },
});
