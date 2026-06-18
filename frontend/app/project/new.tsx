import React, { useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { theme, CONTRACT_LABELS, CONTRACT_DESCRIPTIONS } from "@/src/theme";
import { api } from "@/src/api/client";

const CONTRACTS = ["mudarabah", "musharakah", "murabaha", "qard_hasan"] as const;
type Contract = typeof CONTRACTS[number];

const CATEGORIES = ["Agriculture", "Energy", "Food & Beverage", "Technology", "Healthcare", "Education", "Retail", "Manufacturing"];

const HEROES = [
  "https://images.pexels.com/photos/29440277/pexels-photo-29440277.jpeg",
  "https://images.pexels.com/photos/934350/pexels-photo-934350.jpeg",
  "https://images.unsplash.com/photo-1461695008884-244cb4543d74",
];

export default function NewProject() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [contract, setContract] = useState<Contract>("mudarabah");
  const [amount, setAmount] = useState("");
  const [share, setShare] = useState("");
  const [months, setMonths] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [hero, setHero] = useState(HEROES[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!title.trim() || !description.trim() || !amount) {
      setError("Title, description and amount are required.");
      return;
    }
    setSubmitting(true);
    try {
      const project = await api<{ project_id: string }>("/projects", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          contract_type: contract,
          amount_requested: parseFloat(amount),
          profit_share_pct: share ? parseFloat(share) : undefined,
          repayment_period_months: months ? parseInt(months, 10) : undefined,
          category,
          hero_image_url: hero,
        }),
      });
      router.replace(`/project/${project.project_id}`);
    } catch (e: any) {
      setError(e.message || "Could not create proposal");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]} testID="new-project-screen">
      <View style={styles.header}>
        <Pressable testID="new-back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Feather name="x" size={22} color={theme.colors.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle}>New proposal</Text>
        <View style={{ width: 40 }} />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.field}>
            <Text style={styles.label}>Project title</Text>
            <TextInput testID="new-title-input" value={title} onChangeText={setTitle} placeholder="e.g. Solar Microgrid Expansion" placeholderTextColor={theme.colors.muted} style={styles.input} />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Description</Text>
            <TextInput testID="new-desc-input" value={description} onChangeText={setDescription} multiline placeholder="Describe your vision, impact, and use of funds." placeholderTextColor={theme.colors.muted} style={[styles.input, { minHeight: 120 }]} />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Contract type</Text>
            <View style={styles.contractGrid}>
              {CONTRACTS.map((c) => (
                <Pressable key={c} testID={`new-contract-${c}`} onPress={() => setContract(c)} style={[styles.contractCard, contract === c && styles.contractCardActive]}>
                  <Text style={[styles.contractTitle, contract === c && styles.contractTitleActive]}>{CONTRACT_LABELS[c]}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.helper}>{CONTRACT_DESCRIPTIONS[contract]}</Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Capital sought (USD)</Text>
            <TextInput testID="new-amount-input" value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder="e.g. 25000" placeholderTextColor={theme.colors.muted} style={styles.input} />
          </View>

          {(contract === "mudarabah" || contract === "musharakah") ? (
            <View style={styles.field}>
              <Text style={styles.label}>Investor profit share (%)</Text>
              <TextInput testID="new-share-input" value={share} onChangeText={setShare} keyboardType="numeric" placeholder="e.g. 30" placeholderTextColor={theme.colors.muted} style={styles.input} />
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>Period (months)</Text>
            <TextInput testID="new-months-input" value={months} onChangeText={setMonths} keyboardType="numeric" placeholder="e.g. 24" placeholderTextColor={theme.colors.muted} style={styles.input} />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.spacing.sm }}>
              {CATEGORIES.map((c) => {
                const active = category === c;
                return (
                  <Pressable key={c} testID={`new-cat-${c}`} onPress={() => setCategory(c)} style={[styles.chip, active && styles.chipActive]}>
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{c}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Hero image</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.spacing.sm }}>
              {HEROES.map((h) => {
                const active = hero === h;
                return (
                  <Pressable key={h} testID={`new-hero-${HEROES.indexOf(h)}`} onPress={() => setHero(h)} style={[styles.heroOpt, active && styles.heroOptActive]}>
                    <View style={{ width: 96, height: 64, borderRadius: theme.radius.sm, overflow: "hidden", backgroundColor: theme.colors.surfaceTertiary }}>
                      {/* Cheap preview using bg image url */}
                    </View>
                    <Text style={styles.heroOptText}>Image {HEROES.indexOf(h) + 1}{active ? " ✓" : ""}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {error ? <Text testID="new-error" style={styles.error}>{error}</Text> : null}

          <Pressable testID="new-submit-btn" style={styles.primary} onPress={submit} disabled={submitting}>
            {submitting ? <ActivityIndicator color={theme.colors.onBrandPrimary} /> : <Text style={styles.primaryText}>Publish proposal</Text>}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { color: theme.colors.onSurface, fontSize: 16, fontWeight: "500" },
  scroll: { padding: theme.spacing.lg, gap: theme.spacing.lg, paddingBottom: theme.spacing.xxxl },
  field: { gap: theme.spacing.sm },
  label: { color: theme.colors.onSurfaceTertiary, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  input: { borderBottomWidth: 1, borderBottomColor: theme.colors.borderStrong, paddingVertical: 10, fontSize: 16, color: theme.colors.onSurface },
  contractGrid: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm },
  contractCard: { paddingHorizontal: theme.spacing.md, paddingVertical: 10, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surfaceSecondary },
  contractCardActive: { backgroundColor: theme.colors.brandPrimary, borderColor: theme.colors.brandPrimary },
  contractTitle: { color: theme.colors.onSurface, fontSize: 13, fontWeight: "500" },
  contractTitleActive: { color: theme.colors.onBrandPrimary },
  helper: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  chip: { paddingHorizontal: 14, height: 36, alignItems: "center", justifyContent: "center", borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.colors.borderStrong },
  chipActive: { backgroundColor: theme.colors.brand, borderColor: theme.colors.brand },
  chipText: { color: theme.colors.onSurface, fontSize: 13, fontWeight: "500" },
  chipTextActive: { color: theme.colors.onBrandPrimary },
  heroOpt: { padding: 6, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.border },
  heroOptActive: { borderColor: theme.colors.brand, backgroundColor: theme.colors.brandTertiary },
  heroOptText: { color: theme.colors.onSurface, fontSize: 12, marginTop: 4, textAlign: "center" },
  primary: { backgroundColor: theme.colors.brandPrimary, paddingVertical: 16, borderRadius: theme.radius.pill, alignItems: "center", marginTop: theme.spacing.md },
  primaryText: { color: theme.colors.onBrandPrimary, fontSize: 16, fontWeight: "500" },
  error: { color: theme.colors.error, fontSize: 13 },
});
