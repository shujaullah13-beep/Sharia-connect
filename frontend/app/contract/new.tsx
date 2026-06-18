import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { theme, CONTRACT_LABELS } from "@/src/theme";
import { api } from "@/src/api/client";

interface Interest {
  interest_id: string; project_id: string; investor_id: string; investor_name: string;
  project_title: string; proposed_amount?: number; message?: string; status: string;
}
interface Project {
  project_id: string; contract_type: string; amount_requested: number;
  profit_share_pct?: number; repayment_period_months?: number;
}

export default function NewContract() {
  const { interest_id } = useLocalSearchParams<{ interest_id: string }>();
  const router = useRouter();
  const [interest, setInterest] = useState<Interest | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [amount, setAmount] = useState("");
  const [share, setShare] = useState("");
  const [months, setMonths] = useState("");
  const [terms, setTerms] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const all = await api<Interest[]>("/interests/received");
      const i = all.find((x) => x.interest_id === interest_id);
      if (!i) return;
      setInterest(i);
      setAmount(String(i.proposed_amount || ""));
      const p = await api<Project>(`/projects/${i.project_id}`);
      setProject(p);
      if (p.profit_share_pct) setShare(String(p.profit_share_pct));
      if (p.repayment_period_months) setMonths(String(p.repayment_period_months));
      if (!i.proposed_amount) setAmount(String(p.amount_requested));
    })();
  }, [interest_id]);

  const submit = async () => {
    setError(null);
    if (!interest || !project) return;
    setSubmitting(true);
    try {
      const c = await api<{ contract_id: string }>("/contracts", {
        method: "POST",
        body: JSON.stringify({
          project_id: project.project_id,
          investor_id: interest.investor_id,
          contract_type: project.contract_type,
          amount: parseFloat(amount),
          profit_share_pct: share ? parseFloat(share) : undefined,
          repayment_period_months: months ? parseInt(months, 10) : undefined,
          terms,
        }),
      });
      router.replace(`/contract/${c.contract_id}`);
    } catch (e: any) {
      setError(e.message || "Could not create contract");
    } finally {
      setSubmitting(false);
    }
  };

  if (!interest || !project) {
    return <View style={[styles.container, { alignItems: "center", justifyContent: "center" }]}><ActivityIndicator color={theme.colors.brand} /></View>;
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]} testID="new-contract-screen">
      <View style={styles.header}>
        <Pressable testID="new-contract-back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Feather name="x" size={22} color={theme.colors.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle}>Form contract</Text>
        <View style={{ width: 40 }} />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.kicker}>{CONTRACT_LABELS[project.contract_type].toUpperCase()}</Text>
          <Text style={styles.title}>{interest.project_title}</Text>
          <Text style={styles.subtitle}>with {interest.investor_name}</Text>

          {interest.message ? (
            <View style={styles.quote}>
              <Text style={styles.quoteText}>{`“${interest.message}”`}</Text>
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>Contract amount (USD)</Text>
            <TextInput testID="nc-amount-input" value={amount} onChangeText={setAmount} keyboardType="numeric" style={styles.input} placeholderTextColor={theme.colors.muted} />
          </View>
          {(project.contract_type === "mudarabah" || project.contract_type === "musharakah") ? (
            <View style={styles.field}>
              <Text style={styles.label}>Investor profit share (%)</Text>
              <TextInput testID="nc-share-input" value={share} onChangeText={setShare} keyboardType="numeric" style={styles.input} placeholderTextColor={theme.colors.muted} />
            </View>
          ) : null}
          <View style={styles.field}>
            <Text style={styles.label}>Period (months)</Text>
            <TextInput testID="nc-months-input" value={months} onChangeText={setMonths} keyboardType="numeric" style={styles.input} placeholderTextColor={theme.colors.muted} />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Specific terms</Text>
            <TextInput
              testID="nc-terms-input"
              value={terms}
              onChangeText={setTerms}
              multiline
              style={[styles.input, { minHeight: 100 }]}
              placeholder="Add agreed milestones, risk-sharing details, or notes."
              placeholderTextColor={theme.colors.muted}
            />
          </View>

          {error ? <Text testID="nc-error" style={styles.error}>{error}</Text> : null}

          <Pressable testID="nc-submit-btn" style={styles.primary} onPress={submit} disabled={submitting}>
            {submitting ? <ActivityIndicator color={theme.colors.onBrandPrimary} /> : <Text style={styles.primaryText}>Create contract</Text>}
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
  kicker: { color: theme.colors.muted, fontSize: 11, letterSpacing: 3, fontWeight: "500" },
  title: { color: theme.colors.onSurface, fontSize: 26, fontFamily: theme.font.display },
  subtitle: { color: theme.colors.muted, fontSize: 13 },
  quote: { backgroundColor: theme.colors.surfaceTertiary, padding: theme.spacing.md, borderRadius: theme.radius.md },
  quoteText: { color: theme.colors.onSurfaceTertiary, fontSize: 14, fontStyle: "italic", lineHeight: 20 },
  field: { gap: theme.spacing.sm },
  label: { color: theme.colors.onSurfaceTertiary, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  input: { borderBottomWidth: 1, borderBottomColor: theme.colors.borderStrong, paddingVertical: 10, fontSize: 16, color: theme.colors.onSurface },
  primary: { backgroundColor: theme.colors.brandPrimary, paddingVertical: 16, borderRadius: theme.radius.pill, alignItems: "center", marginTop: theme.spacing.md },
  primaryText: { color: theme.colors.onBrandPrimary, fontSize: 16, fontWeight: "500" },
  error: { color: theme.colors.error, fontSize: 13 },
});
