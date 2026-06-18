import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { theme, CONTRACT_LABELS, CONTRACT_DESCRIPTIONS } from "@/src/theme";
import { api } from "@/src/api/client";
import { useAuth } from "@/src/context/auth";

interface Contract {
  contract_id: string;
  project_id: string; project_title: string;
  entrepreneur_id: string; entrepreneur_name: string;
  investor_id: string; investor_name: string;
  contract_type: string; amount: number;
  profit_share_pct?: number; repayment_period_months?: number;
  terms?: string; status: string; created_at: string;
}
interface Payment {
  payment_id: string; session_id: string; amount: number; currency: string; kind: string; status: string; payment_status: string; created_at: string;
}

export default function ContractDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [contract, setContract] = useState<Contract | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payKind, setPayKind] = useState<"disbursement" | "return">("disbursement");

  const load = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([
        api<Contract>(`/contracts/${id}`),
        api<Payment[]>(`/contracts/${id}/payments`),
      ]);
      setContract(c);
      setPayments(p);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const updateStatus = async (status: string) => {
    setBusy(true);
    try {
      await api(`/contracts/${id}/status`, { method: "PUT", body: JSON.stringify({ status }) });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const openCheckout = async () => {
    if (!contract || !payAmount) return;
    setBusy(true);
    try {
      const origin =
        Platform.OS === "web"
          ? (typeof window !== "undefined" ? window.location.origin : "")
          : (process.env.EXPO_PUBLIC_BACKEND_URL || "");
      const res = await api<{ url: string; session_id: string }>("/payments/checkout", {
        method: "POST",
        body: JSON.stringify({
          contract_id: contract.contract_id,
          amount: parseFloat(payAmount),
          kind: payKind,
          origin_url: origin,
        }),
      });
      if (Platform.OS === "web") {
        window.location.href = res.url;
      } else {
        const redirectUrl = Linking.createURL("payment/success");
        const result = await WebBrowser.openAuthSessionAsync(res.url, redirectUrl);
        if (result.type === "success" || result.type === "dismiss") {
          router.push(`/payment/${res.session_id}`);
        }
      }
    } catch (e: any) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  if (loading || !contract) {
    return <View style={[styles.container, { alignItems: "center", justifyContent: "center" }]}><ActivityIndicator color={theme.colors.brand} /></View>;
  }

  const isEntrepreneur = user?.user_id === contract.entrepreneur_id;
  const counterparty = isEntrepreneur ? contract.investor_name : contract.entrepreneur_name;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined} testID="contract-screen">
      <SafeAreaView edges={["top"]} style={styles.headerSafe}>
        <View style={styles.header}>
          <Pressable testID="contract-back-btn" onPress={() => router.back()} style={styles.iconBtn}>
            <Feather name="arrow-left" size={22} color={theme.colors.onSurface} />
          </Pressable>
          <Text style={styles.headerTitle}>Contract</Text>
          <View style={{ width: 40 }} />
        </View>
      </SafeAreaView>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 240 + insets.bottom }}>
        <Text style={styles.kicker}>{CONTRACT_LABELS[contract.contract_type].toUpperCase()}</Text>
        <Text style={styles.title}>{contract.project_title}</Text>
        <Text style={styles.subtitle}>with {counterparty}</Text>

        <View style={styles.statusRow}>
          <View style={[styles.statusBadge, statusStyle(contract.status)]}>
            <Text style={[styles.statusText, statusTextStyle(contract.status)]}>{contract.status}</Text>
          </View>
        </View>

        <View style={styles.metricsBlock}>
          <View style={styles.metricItem}>
            <Text style={styles.metricLabel}>Amount</Text>
            <Text style={styles.metricValue}>${contract.amount.toLocaleString()}</Text>
          </View>
          {contract.profit_share_pct ? (
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>Investor share</Text>
              <Text style={styles.metricValue}>{contract.profit_share_pct}%</Text>
            </View>
          ) : null}
          {contract.repayment_period_months ? (
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>Period</Text>
              <Text style={styles.metricValue}>{contract.repayment_period_months} mo</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.sectionLabel}>About this contract</Text>
        <Text style={styles.body1}>{CONTRACT_DESCRIPTIONS[contract.contract_type]}</Text>
        {contract.terms ? <Text style={[styles.body1, { marginTop: theme.spacing.md }]}>{contract.terms}</Text> : null}

        {contract.status === "proposed" ? (
          <View style={styles.actions}>
            <Pressable testID="contract-activate-btn" style={styles.primary} onPress={() => updateStatus("active")} disabled={busy}>
              {busy ? <ActivityIndicator color={theme.colors.onBrandPrimary} /> : <Text style={styles.primaryText}>Mark as Active</Text>}
            </Pressable>
            <Pressable testID="contract-cancel-btn" style={styles.outline} onPress={() => updateStatus("cancelled")} disabled={busy}>
              <Text style={styles.outlineText}>Cancel</Text>
            </Pressable>
          </View>
        ) : null}
        {contract.status === "active" ? (
          <Pressable testID="contract-complete-btn" style={[styles.primary, { marginTop: theme.spacing.lg }]} onPress={() => updateStatus("completed")} disabled={busy}>
            <Text style={styles.primaryText}>Mark as Completed</Text>
          </Pressable>
        ) : null}

        <Text style={styles.sectionLabel}>Payments</Text>
        {payments.length === 0 ? (
          <Text style={styles.muted}>No payments yet. Record disbursements or returns below.</Text>
        ) : (
          payments.map((p) => (
            <Pressable
              key={p.payment_id}
              testID={`payment-row-${p.payment_id}`}
              style={styles.paymentRow}
              onPress={() => router.push(`/payment/${p.session_id}`)}
            >
              <View>
                <Text style={styles.paymentTitle}>{p.kind === "disbursement" ? "Disbursement" : "Return"}</Text>
                <Text style={styles.paymentMeta}>{p.payment_status} · {new Date(p.created_at).toLocaleDateString()}</Text>
              </View>
              <Text style={styles.paymentAmount}>${p.amount.toLocaleString()}</Text>
            </Pressable>
          ))
        )}

        {contract.status !== "cancelled" ? (
          <View style={styles.payForm}>
            <Text style={styles.sectionLabel}>Record a payment</Text>
            <View style={{ flexDirection: "row", gap: theme.spacing.sm, marginBottom: theme.spacing.md }}>
              <Pressable testID="pay-kind-disbursement" style={[styles.kindBtn, payKind === "disbursement" && styles.kindBtnActive]} onPress={() => setPayKind("disbursement")}>
                <Text style={[styles.kindText, payKind === "disbursement" && styles.kindTextActive]}>Disbursement</Text>
              </Pressable>
              <Pressable testID="pay-kind-return" style={[styles.kindBtn, payKind === "return" && styles.kindBtnActive]} onPress={() => setPayKind("return")}>
                <Text style={[styles.kindText, payKind === "return" && styles.kindTextActive]}>Return</Text>
              </Pressable>
            </View>
            <TextInput testID="pay-amount-input" value={payAmount} onChangeText={setPayAmount} keyboardType="numeric" placeholder="Amount (USD)" placeholderTextColor={theme.colors.muted} style={styles.input} />
            <Pressable testID="pay-checkout-btn" style={[styles.primary, { marginTop: theme.spacing.md }]} onPress={openCheckout} disabled={busy || !payAmount}>
              {busy ? <ActivityIndicator color={theme.colors.onBrandPrimary} /> : <Text style={styles.primaryText}>Pay with Stripe</Text>}
            </Pressable>
            <Text style={styles.helper}>Test mode — use Stripe test card 4242 4242 4242 4242.</Text>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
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
  headerSafe: { backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.divider },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: theme.spacing.md },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { color: theme.colors.onSurface, fontSize: 16, fontWeight: "500" },
  kicker: { color: theme.colors.muted, fontSize: 11, letterSpacing: 3, fontWeight: "500" },
  title: { color: theme.colors.onSurface, fontSize: 28, fontFamily: theme.font.display, marginTop: 4 },
  subtitle: { color: theme.colors.muted, fontSize: 14, marginTop: 4 },
  statusRow: { flexDirection: "row", marginTop: theme.spacing.md },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: theme.radius.pill },
  statusText: { fontSize: 11, fontWeight: "500", letterSpacing: 1, textTransform: "uppercase" },
  metricsBlock: { flexDirection: "row", gap: theme.spacing.xl, paddingVertical: theme.spacing.xl, borderTopWidth: 1, borderBottomWidth: 1, borderColor: theme.colors.divider, marginTop: theme.spacing.xl, flexWrap: "wrap" },
  metricItem: { minWidth: 100 },
  metricLabel: { color: theme.colors.muted, fontSize: 11, letterSpacing: 2, textTransform: "uppercase" },
  metricValue: { color: theme.colors.onSurface, fontSize: 22, fontFamily: theme.font.display, marginTop: 4 },
  sectionLabel: { color: theme.colors.onSurfaceTertiary, fontSize: 12, letterSpacing: 2, textTransform: "uppercase", marginTop: theme.spacing.xl, marginBottom: theme.spacing.sm },
  body1: { color: theme.colors.onSurface, fontSize: 15, lineHeight: 22 },
  actions: { gap: theme.spacing.sm, marginTop: theme.spacing.lg },
  primary: { backgroundColor: theme.colors.brandPrimary, paddingVertical: 14, borderRadius: theme.radius.pill, alignItems: "center" },
  primaryText: { color: theme.colors.onBrandPrimary, fontSize: 15, fontWeight: "500" },
  outline: { paddingVertical: 14, borderRadius: theme.radius.pill, alignItems: "center", borderWidth: 1, borderColor: theme.colors.borderStrong },
  outlineText: { color: theme.colors.onSurface, fontSize: 15, fontWeight: "500" },
  paymentRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.divider },
  paymentTitle: { color: theme.colors.onSurface, fontSize: 15, fontWeight: "500" },
  paymentMeta: { color: theme.colors.muted, fontSize: 12, marginTop: 2, textTransform: "capitalize" },
  paymentAmount: { color: theme.colors.onSurface, fontSize: 15, fontWeight: "500" },
  muted: { color: theme.colors.muted, fontSize: 13 },
  payForm: { marginTop: theme.spacing.xl },
  kindBtn: { flex: 1, paddingVertical: 10, borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.colors.borderStrong, alignItems: "center" },
  kindBtnActive: { backgroundColor: theme.colors.brand, borderColor: theme.colors.brand },
  kindText: { color: theme.colors.onSurface, fontSize: 13, fontWeight: "500" },
  kindTextActive: { color: theme.colors.onBrandPrimary },
  input: { borderBottomWidth: 1, borderBottomColor: theme.colors.borderStrong, paddingVertical: 10, fontSize: 16, color: theme.colors.onSurface },
  helper: { color: theme.colors.muted, fontSize: 12, marginTop: theme.spacing.sm, textAlign: "center" },
});
