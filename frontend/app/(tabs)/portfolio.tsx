import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator, RefreshControl, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Image } from "expo-image";
import { theme, CONTRACT_LABELS } from "@/src/theme";
import { api } from "@/src/api/client";
import { useAuth } from "@/src/context/auth";

interface Contract {
  contract_id: string;
  project_title: string;
  contract_type: string;
  amount: number;
  status: string;
  entrepreneur_name: string;
  investor_name: string;
  created_at: string;
}
interface Project {
  project_id: string; title: string; contract_type: string; amount_requested: number; amount_raised: number; interests_count: number; status: string;
}
interface Interest {
  interest_id: string; project_id: string; project_title: string; status: string; created_at: string; investor_name?: string; investor_id?: string; proposed_amount?: number; message?: string;
}

export default function Portfolio() {
  const router = useRouter();
  const { user } = useAuth();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [interests, setInterests] = useState<Interest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [c, p, i] = await Promise.all([
        api<Contract[]>("/contracts"),
        user?.role === "entrepreneur" ? api<Project[]>("/projects/me") : Promise.resolve([] as Project[]),
        user?.role === "investor"
          ? api<Interest[]>("/interests/sent")
          : api<Interest[]>("/interests/received"),
      ]);
      setContracts(c);
      setProjects(p);
      setInterests(i);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.role]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const totalActive = contracts.filter((c) => c.status === "active").reduce((s, c) => s + c.amount, 0);
  const totalProposed = contracts.filter((c) => c.status === "proposed").reduce((s, c) => s + c.amount, 0);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.loaderWrap}><ActivityIndicator color={theme.colors.brand} /></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]} testID="portfolio-screen">
      <ScrollView
        contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={theme.colors.brand} />}
      >
        <Text style={styles.kicker}>YOUR LEDGER</Text>
        <Text style={styles.title}>Portfolio</Text>

        <View style={styles.metricsCol}>
          <View>
            <Text style={styles.metricLabel}>Active capital</Text>
            <Text style={styles.bigNumber}>${totalActive.toLocaleString()}</Text>
          </View>
          <View style={styles.metricsRow}>
            <View style={styles.metricBlock}>
              <Text style={styles.metricLabel}>Pending</Text>
              <Text style={styles.metricValue}>${totalProposed.toLocaleString()}</Text>
            </View>
            <View style={styles.metricBlock}>
              <Text style={styles.metricLabel}>Contracts</Text>
              <Text style={styles.metricValue}>{contracts.length}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionLabel}>Contracts</Text>
        {contracts.length === 0 ? (
          <View style={styles.empty} testID="portfolio-contracts-empty">
            <Image source={{ uri: "https://images.pexels.com/photos/32796489/pexels-photo-32796489.jpeg" }} style={styles.emptyImage} contentFit="cover" />
            <Text style={styles.emptyTitle}>Your portfolio awaits its first ethical investment.</Text>
            <Pressable testID="portfolio-discover-btn" style={styles.cta} onPress={() => router.push("/(tabs)/marketplace")}>
              <Text style={styles.ctaText}>Discover projects</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ gap: 0 }}>
            {contracts.map((c) => (
              <Pressable
                key={c.contract_id}
                testID={`contract-row-${c.contract_id}`}
                style={styles.row}
                onPress={() => router.push(`/contract/${c.contract_id}`)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{c.project_title}</Text>
                  <Text style={styles.rowMeta}>
                    {CONTRACT_LABELS[c.contract_type]} · {user?.role === "investor" ? `with ${c.entrepreneur_name}` : `with ${c.investor_name}`}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={styles.rowAmount}>${c.amount.toLocaleString()}</Text>
                  <View style={[styles.statusBadge, statusStyle(c.status)]}>
                    <Text style={[styles.statusText, statusTextStyle(c.status)]}>{c.status}</Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {user?.role === "entrepreneur" && projects.length > 0 ? (
          <>
            <Text style={styles.sectionLabel}>Your proposals</Text>
            {projects.map((p) => (
              <Pressable key={p.project_id} testID={`my-project-${p.project_id}`} style={styles.row} onPress={() => router.push(`/project/${p.project_id}`)}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{p.title}</Text>
                  <Text style={styles.rowMeta}>{CONTRACT_LABELS[p.contract_type]} · {p.interests_count} interested</Text>
                </View>
                <Text style={styles.rowAmount}>${p.amount_requested.toLocaleString()}</Text>
              </Pressable>
            ))}
          </>
        ) : null}

        {interests.length > 0 ? (
          <>
            <Text style={styles.sectionLabel}>{user?.role === "investor" ? "Interests sent" : "Interests received"}</Text>
            {interests.map((i) => (
              <Pressable
                key={i.interest_id}
                testID={`interest-row-${i.interest_id}`}
                style={styles.row}
                onPress={() =>
                  user?.role === "entrepreneur"
                    ? router.push({ pathname: "/contract/new", params: { interest_id: i.interest_id } })
                    : router.push(`/project/${i.project_id}`)
                }
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{i.project_title}</Text>
                  <Text style={styles.rowMeta}>
                    {user?.role === "investor" ? `Status: ${i.status}` : `From ${i.investor_name}${i.proposed_amount ? ` · $${i.proposed_amount.toLocaleString()}` : ""}`}
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color={theme.colors.muted} />
              </Pressable>
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function statusStyle(s: string) {
  if (s === "active") return { backgroundColor: theme.colors.brandTertiary };
  if (s === "completed") return { backgroundColor: theme.colors.surfaceTertiary };
  if (s === "cancelled") return { backgroundColor: "#F4DDDD" };
  return { backgroundColor: theme.colors.surfaceTertiary };
}
function statusTextStyle(s: string) {
  if (s === "active") return { color: theme.colors.brand };
  if (s === "cancelled") return { color: theme.colors.error };
  return { color: theme.colors.onSurfaceTertiary };
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  loaderWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  kicker: { color: theme.colors.muted, fontSize: 11, letterSpacing: 3, fontWeight: "500" },
  title: { color: theme.colors.onSurface, fontSize: 36, fontFamily: theme.font.display, marginBottom: theme.spacing.xl },
  metricsCol: { gap: theme.spacing.xl, paddingBottom: theme.spacing.xl, borderBottomWidth: 1, borderBottomColor: theme.colors.divider },
  metricsRow: { flexDirection: "row", gap: theme.spacing.xl },
  metricBlock: { flex: 1 },
  metricLabel: { color: theme.colors.muted, fontSize: 11, letterSpacing: 2, textTransform: "uppercase" },
  metricValue: { color: theme.colors.onSurface, fontSize: 22, fontFamily: theme.font.display, marginTop: 4 },
  bigNumber: { color: theme.colors.brand, fontSize: 42, fontFamily: theme.font.display, marginTop: 4 },
  sectionLabel: { color: theme.colors.onSurfaceTertiary, fontSize: 12, letterSpacing: 2, textTransform: "uppercase", marginTop: theme.spacing.xl, marginBottom: theme.spacing.md },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.divider, gap: theme.spacing.md },
  rowTitle: { color: theme.colors.onSurface, fontSize: 16, fontWeight: "500" },
  rowMeta: { color: theme.colors.muted, fontSize: 12, marginTop: 2 },
  rowAmount: { color: theme.colors.onSurface, fontSize: 15, fontWeight: "500" },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: theme.radius.pill, marginTop: 4 },
  statusText: { fontSize: 10, fontWeight: "500", letterSpacing: 0.5, textTransform: "uppercase" },
  empty: { alignItems: "center", padding: theme.spacing.xl, gap: theme.spacing.md },
  emptyImage: { width: 120, height: 120, borderRadius: theme.radius.lg },
  emptyTitle: { color: theme.colors.onSurface, fontSize: 18, fontFamily: theme.font.display, textAlign: "center", maxWidth: 280 },
  cta: { backgroundColor: theme.colors.brandPrimary, paddingHorizontal: theme.spacing.xl, paddingVertical: 12, borderRadius: theme.radius.pill },
  ctaText: { color: theme.colors.onBrandPrimary, fontWeight: "500" },
});
