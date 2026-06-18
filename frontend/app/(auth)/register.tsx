import React, { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { theme } from "@/src/theme";
import { useAuth, UserRole } from "@/src/context/auth";

export default function Register() {
  const router = useRouter();
  const { register: doRegister, loginWithGoogle } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("entrepreneur");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!name.trim() || !email.trim() || password.length < 6) {
      setError("Please complete all fields. Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    try {
      await doRegister(email.trim().toLowerCase(), password, name.trim(), role);
      router.replace("/(tabs)/marketplace");
    } catch (e: any) {
      setError(e.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const onGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      await loginWithGoogle(role);
      router.replace("/(tabs)/marketplace");
    } catch (e: any) {
      setError(e.message || "Google sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]} testID="register-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable testID="register-back-btn" onPress={() => router.back()} style={styles.back}>
            <Feather name="arrow-left" size={22} color={theme.colors.onSurface} />
          </Pressable>
          <Text style={styles.kicker}>CREATE ACCOUNT</Text>
          <Text style={styles.title}>Join an ethical capital community.</Text>

          <View style={styles.roleRow}>
            {(["entrepreneur", "investor"] as UserRole[]).map((r) => (
              <Pressable
                key={r}
                testID={`register-role-${r}`}
                onPress={() => setRole(r)}
                style={[styles.roleCard, role === r && styles.roleCardActive]}
              >
                <Feather
                  name={r === "entrepreneur" ? "feather" : "trending-up"}
                  size={20}
                  color={role === r ? theme.colors.onBrandPrimary : theme.colors.onSurface}
                />
                <Text style={[styles.roleText, role === r && styles.roleTextActive]}>
                  {r === "entrepreneur" ? "Entrepreneur" : "Investor"}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.fields}>
            <View style={styles.field}>
              <Text style={styles.label}>Full name</Text>
              <TextInput testID="register-name-input" value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={theme.colors.muted} style={styles.input} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput testID="register-email-input" value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={theme.colors.muted} autoCapitalize="none" keyboardType="email-address" style={styles.input} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <TextInput testID="register-password-input" value={password} onChangeText={setPassword} placeholder="At least 6 characters" placeholderTextColor={theme.colors.muted} secureTextEntry style={styles.input} />
            </View>
          </View>

          {error ? <Text testID="register-error-text" style={styles.error}>{error}</Text> : null}

          <Pressable testID="register-submit-btn" style={styles.primary} onPress={submit} disabled={loading}>
            {loading ? <ActivityIndicator color={theme.colors.onBrandPrimary} /> : <Text style={styles.primaryText}>Create account</Text>}
          </Pressable>

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          <Pressable testID="register-google-btn" style={styles.googleBtn} onPress={onGoogle} disabled={loading}>
            <Feather name="chrome" size={18} color={theme.colors.onSurface} />
            <Text style={styles.googleText}>Continue with Google</Text>
          </Pressable>

          <Pressable testID="register-go-login" onPress={() => router.replace("/(auth)/login")} style={styles.footer}>
            <Text style={styles.footerText}>
              Already a member? <Text style={styles.footerLink}>Sign in</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  scroll: { padding: theme.spacing.xl, paddingTop: theme.spacing.md, gap: theme.spacing.lg },
  back: { width: 40, height: 40, alignItems: "flex-start", justifyContent: "center" },
  kicker: { color: theme.colors.muted, fontSize: 11, letterSpacing: 3, fontWeight: "500" },
  title: { color: theme.colors.onSurface, fontSize: 30, lineHeight: 36, fontFamily: theme.font.display, marginBottom: theme.spacing.md },
  roleRow: { flexDirection: "row", gap: theme.spacing.md, marginBottom: theme.spacing.md },
  roleCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingVertical: 14,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surfaceSecondary,
  },
  roleCardActive: { backgroundColor: theme.colors.brandPrimary, borderColor: theme.colors.brandPrimary },
  roleText: { color: theme.colors.onSurface, fontWeight: "500", fontSize: 14 },
  roleTextActive: { color: theme.colors.onBrandPrimary },
  fields: { gap: theme.spacing.lg },
  field: { gap: theme.spacing.sm },
  label: { color: theme.colors.onSurfaceTertiary, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  input: { borderBottomWidth: 1, borderBottomColor: theme.colors.borderStrong, paddingVertical: theme.spacing.md, fontSize: 16, color: theme.colors.onSurface },
  primary: { backgroundColor: theme.colors.brandPrimary, paddingVertical: 16, borderRadius: theme.radius.pill, alignItems: "center", marginTop: theme.spacing.lg },
  primaryText: { color: theme.colors.onBrandPrimary, fontSize: 16, fontWeight: "500" },
  divider: { flexDirection: "row", alignItems: "center", gap: theme.spacing.md, marginVertical: theme.spacing.sm },
  dividerLine: { flex: 1, height: 1, backgroundColor: theme.colors.divider },
  dividerText: { color: theme.colors.muted, fontSize: 12 },
  googleBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: theme.spacing.sm, borderWidth: 1, borderColor: theme.colors.borderStrong, paddingVertical: 14, borderRadius: theme.radius.pill },
  googleText: { color: theme.colors.onSurface, fontSize: 15, fontWeight: "500" },
  footer: { alignItems: "center", marginTop: theme.spacing.md },
  footerText: { color: theme.colors.muted, fontSize: 14 },
  footerLink: { color: theme.colors.brand, fontWeight: "500", textDecorationLine: "underline" },
  error: { color: theme.colors.error, fontSize: 13 },
});
