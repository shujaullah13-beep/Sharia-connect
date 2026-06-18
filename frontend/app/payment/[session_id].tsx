import React, { useEffect, useState, useCallback, useRef } from "react";
import { View, Text, StyleSheet, ActivityIndicator, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { theme } from "@/src/theme";
import { api } from "@/src/api/client";

interface Payment {
  payment_id: string; session_id: string; amount: number; currency: string; kind: string;
  status: string; payment_status: string; contract_id: string;
}

export default function PaymentStatus() {
  const { session_id } = useLocalSearchParams<{ session_id: string }>();
  const router = useRouter();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [attempts, setAttempts] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const poll = useCallback(async () => {
    try {
      const p = await api<Payment>(`/payments/status/${session_id}`);
      setPayment(p);
      if (p.payment_status === "paid" || p.status === "expired") {
        if (intervalRef.current) clearInterval(intervalRef.current);
      }
    } catch {}
    setAttempts((a) => a + 1);
  }, [session_id]);

  useEffect(() => {
    poll();
    intervalRef.current = setInterval(poll, 2500);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [poll]);

  // Stop after 10 attempts
  useEffect(() => {
    if (attempts > 10 && intervalRef.current) clearInterval(intervalRef.current);
  }, [attempts]);

  const paid = payment?.payment_status === "paid";
  const failed = payment?.status === "expired" || (attempts > 10 && !paid);

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]} testID="payment-status-screen">
      <View style={styles.center}>
        {paid ? (
          <>
            <View style={[styles.iconCircle, { backgroundColor: theme.colors.brand }]}>
              <Feather name="check" size={36} color={theme.colors.onBrandPrimary} />
            </View>
            <Text style={styles.title}>Payment received</Text>
            <Text style={styles.subtitle}>${payment?.amount.toLocaleString()} {payment?.kind === "disbursement" ? "disbursed" : "returned"}.</Text>
          </>
        ) : failed ? (
          <>
            <View style={[styles.iconCircle, { backgroundColor: theme.colors.error }]}>
              <Feather name="x" size={36} color={theme.colors.onError} />
            </View>
            <Text style={styles.title}>Payment not completed</Text>
            <Text style={styles.subtitle}>You can retry from the contract page.</Text>
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={theme.colors.brand} />
            <Text style={[styles.title, { marginTop: theme.spacing.lg }]}>Confirming payment…</Text>
            <Text style={styles.subtitle}>This usually takes a few seconds.</Text>
          </>
        )}
      </View>
      <View style={styles.footer}>
        <Pressable
          testID="payment-return-btn"
          style={styles.primary}
          onPress={() => payment ? router.replace(`/contract/${payment.contract_id}`) : router.replace("/(tabs)/portfolio")}
        >
          <Text style={styles.primaryText}>Return to contract</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: theme.spacing.xl, gap: theme.spacing.sm },
  iconCircle: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center", marginBottom: theme.spacing.lg },
  title: { color: theme.colors.onSurface, fontSize: 26, fontFamily: theme.font.display, textAlign: "center" },
  subtitle: { color: theme.colors.muted, fontSize: 14, textAlign: "center", lineHeight: 20 },
  footer: { padding: theme.spacing.lg },
  primary: { backgroundColor: theme.colors.brandPrimary, paddingVertical: 16, borderRadius: theme.radius.pill, alignItems: "center" },
  primaryText: { color: theme.colors.onBrandPrimary, fontSize: 16, fontWeight: "500" },
});
