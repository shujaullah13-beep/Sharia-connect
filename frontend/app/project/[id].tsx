import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { theme, CONTRACT_LABELS, CONTRACT_DESCRIPTIONS } from "@/src/theme";
import { api } from "@/src/api/client";
import { useAuth } from "@/src/context/auth";

interface Project {
  project_id: string; owner_id: string; owner_name: string;
  title: string; description: string;
  contract_type: string; amount_requested: number; amount_raised: number;
  profit_share_pct?: number; repayment_period_months?: number;
  category: string; hero_image_url?: string;
  status: string; interests_count: number;
}

export default function ProjectDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showInterest, setShowInterest] = useState(false);
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<Project>(`/projects/${id}`);
      setProject(data);
    } finally { setLoading(false); }
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const expressInterest = async () => {
    if (!project) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await api(`/projects/${project.project_id}/interest`, {
        method: "POST",
        body: JSON.stringify({
          project_id: project.project_id,
          message: message.trim(),
          proposed_amount: amount ? parseFloat(amount) : undefined,
        }),
      });
      setFeedback("Interest sent. Start a conversation below.");
      setShowInterest(false);
      // Auto-start conversation
      const conv = await api<{ conversation_id: string }>("/conversations", {
        method: "POST",
        body: JSON.stringify({ other_user_id: project.owner_id, project_id: project.project_id }),
      });
      setTimeout(() => router.push(`/chat/${conv.conversation_id}`), 600);
    } catch (e: any) {
      setFeedback(e.message || "Could not express interest");
    } finally {
      setSubmitting(false);
    }
  };

  const messageOwner = async () => {
    if (!project) return;
    const conv = await api<{ conversation_id: string }>("/conversations", {
      method: "POST",
      body: JSON.stringify({ other_user_id: project.owner_id, project_id: project.project_id }),
    });
    router.push(`/chat/${conv.conversation_id}`);
  };

  if (loading || !project) {
    return (
      <View style={[styles.container, { alignItems: "center", justifyContent: "center" }]}>
        <ActivityIndicator color={theme.colors.brand} />
      </View>
    );
  }

  const isOwner = user?.user_id === project.owner_id;
  const canExpressInterest = user?.role === "investor" && !isOwner;
  const pct = project.amount_requested ? Math.min(100, (project.amount_raised / project.amount_requested) * 100) : 0;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined} testID="project-detail-screen">
      <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
        <View style={styles.heroWrap}>
          <Image source={{ uri: project.hero_image_url }} style={styles.hero} contentFit="cover" />
          <LinearGradient colors={["rgba(28,27,25,0.2)", "rgba(28,27,25,0.85)"]} style={StyleSheet.absoluteFillObject} />
          <SafeAreaView edges={["top"]} style={styles.heroOverlay}>
            <Pressable testID="project-back-btn" onPress={() => router.back()} style={styles.iconBtn}>
              <Feather name="arrow-left" size={20} color={theme.colors.onSurfaceInverse} />
            </Pressable>
          </SafeAreaView>
          <View style={styles.heroBody}>
            <View style={styles.chipRow}>
              <View style={styles.contractChip}>
                <Text style={styles.contractChipText}>{CONTRACT_LABELS[project.contract_type]}</Text>
              </View>
              <View style={styles.categoryChip}>
                <Text style={styles.categoryChipText}>{project.category}</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>{project.title}</Text>
            <Text style={styles.heroBy}>by {project.owner_name}</Text>
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.metricsRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.metricLabel}>Capital sought</Text>
              <Text style={styles.metricValue}>${project.amount_requested.toLocaleString()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.metricLabel}>Raised</Text>
              <Text style={styles.metricValue}>${project.amount_raised.toLocaleString()}</Text>
            </View>
          </View>
          <View style={styles.progress}>
            <View style={[styles.progressBar, { width: `${pct}%` }]} />
          </View>

          <Text style={styles.sectionLabel}>About this project</Text>
          <Text style={styles.body1}>{project.description}</Text>

          <Text style={styles.sectionLabel}>Contract terms</Text>
          <View style={styles.termRow}>
            <Text style={styles.termLabel}>Type</Text>
            <Text style={styles.termValue}>{CONTRACT_LABELS[project.contract_type]}</Text>
          </View>
          <Text style={styles.contractDesc}>{CONTRACT_DESCRIPTIONS[project.contract_type]}</Text>
          {project.profit_share_pct ? (
            <View style={styles.termRow}>
              <Text style={styles.termLabel}>Profit share</Text>
              <Text style={styles.termValue}>{project.profit_share_pct}% to investor</Text>
            </View>
          ) : null}
          {project.repayment_period_months ? (
            <View style={styles.termRow}>
              <Text style={styles.termLabel}>Period</Text>
              <Text style={styles.termValue}>{project.repayment_period_months} months</Text>
            </View>
          ) : null}

          {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}

          {showInterest && canExpressInterest ? (
            <View style={styles.interestForm}>
              <Text style={styles.sectionLabel}>Your offer</Text>
              <View style={styles.field}>
                <Text style={styles.label}>Proposed amount (USD)</Text>
                <TextInput
                  testID="interest-amount-input"
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="numeric"
                  style={styles.input}
                  placeholder="e.g. 5000"
                  placeholderTextColor={theme.colors.muted}
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>Message</Text>
                <TextInput
                  testID="interest-message-input"
                  value={message}
                  onChangeText={setMessage}
                  multiline
                  style={[styles.input, { minHeight: 80 }]}
                  placeholder="Share why this project resonates"
                  placeholderTextColor={theme.colors.muted}
                />
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {isOwner ? (
          <Pressable testID="project-view-interests-btn" style={styles.primary} onPress={() => router.push("/(tabs)/portfolio")}>
            <Text style={styles.primaryText}>View interests in portfolio</Text>
          </Pressable>
        ) : canExpressInterest ? (
          <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
            <Pressable testID="project-message-btn" style={styles.secondary} onPress={messageOwner}>
              <Feather name="message-circle" size={18} color={theme.colors.onSurface} />
            </Pressable>
            <Pressable
              testID="project-express-interest-btn"
              style={[styles.primary, { flex: 1 }]}
              onPress={() => (showInterest ? expressInterest() : setShowInterest(true))}
              disabled={submitting}
            >
              {submitting ? <ActivityIndicator color={theme.colors.onBrandPrimary} /> : <Text style={styles.primaryText}>{showInterest ? "Send interest" : "Express interest"}</Text>}
            </Pressable>
          </View>
        ) : (
          <Pressable testID="project-message-btn" style={styles.primary} onPress={messageOwner}>
            <Text style={styles.primaryText}>Message owner</Text>
          </Pressable>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  heroWrap: { height: 320, backgroundColor: theme.colors.surfaceTertiary },
  hero: { width: "100%", height: "100%" },
  heroOverlay: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.sm },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(28,27,25,0.4)" },
  heroBody: { position: "absolute", left: 0, right: 0, bottom: 0, padding: theme.spacing.lg, gap: theme.spacing.sm },
  chipRow: { flexDirection: "row", gap: theme.spacing.sm },
  contractChip: { backgroundColor: theme.colors.brandTertiary, paddingHorizontal: 10, paddingVertical: 5, borderRadius: theme.radius.pill },
  contractChipText: { color: theme.colors.onBrandTertiary, fontSize: 11, fontWeight: "500", letterSpacing: 0.5 },
  categoryChip: { backgroundColor: "rgba(253,251,247,0.18)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: theme.radius.pill },
  categoryChipText: { color: theme.colors.onSurfaceInverse, fontSize: 11, fontWeight: "500" },
  heroTitle: { color: theme.colors.onSurfaceInverse, fontSize: 28, fontFamily: theme.font.display, lineHeight: 32 },
  heroBy: { color: "rgba(253,251,247,0.85)", fontSize: 13 },
  body: { padding: theme.spacing.lg, gap: theme.spacing.md },
  metricsRow: { flexDirection: "row", gap: theme.spacing.lg },
  metricLabel: { color: theme.colors.muted, fontSize: 11, letterSpacing: 2, textTransform: "uppercase" },
  metricValue: { color: theme.colors.onSurface, fontSize: 24, fontFamily: theme.font.display, marginTop: 4 },
  progress: { height: 4, backgroundColor: theme.colors.surfaceTertiary, borderRadius: 2, overflow: "hidden" },
  progressBar: { height: "100%", backgroundColor: theme.colors.brandPrimary },
  sectionLabel: { color: theme.colors.onSurfaceTertiary, fontSize: 12, letterSpacing: 2, textTransform: "uppercase", marginTop: theme.spacing.lg },
  body1: { color: theme.colors.onSurface, fontSize: 15, lineHeight: 24 },
  termRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: theme.spacing.sm, borderBottomWidth: 1, borderBottomColor: theme.colors.divider },
  termLabel: { color: theme.colors.muted, fontSize: 13 },
  termValue: { color: theme.colors.onSurface, fontSize: 15, fontWeight: "500" },
  contractDesc: { color: theme.colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  feedback: { color: theme.colors.brand, fontSize: 13, marginTop: theme.spacing.md, paddingVertical: theme.spacing.sm, backgroundColor: theme.colors.brandTertiary, paddingHorizontal: theme.spacing.md, borderRadius: theme.radius.md },
  interestForm: { gap: theme.spacing.lg, marginTop: theme.spacing.sm },
  field: { gap: theme.spacing.sm },
  label: { color: theme.colors.onSurfaceTertiary, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  input: { borderBottomWidth: 1, borderBottomColor: theme.colors.borderStrong, paddingVertical: 10, fontSize: 16, color: theme.colors.onSurface },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, padding: theme.spacing.lg, backgroundColor: theme.colors.surface, borderTopWidth: 1, borderTopColor: theme.colors.border },
  primary: { backgroundColor: theme.colors.brandPrimary, paddingVertical: 16, borderRadius: theme.radius.pill, alignItems: "center" },
  primaryText: { color: theme.colors.onBrandPrimary, fontSize: 16, fontWeight: "500" },
  secondary: { width: 56, borderRadius: theme.radius.pill, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.colors.borderStrong },
});
