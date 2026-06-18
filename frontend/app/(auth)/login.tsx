import React, { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { theme } from "@/src/theme";
import { useAuth } from "@/src/context/auth";

export default function Login() {
  const router = useRouter();
  const { login, loginWithGoogle } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError("Email and password are required");
      return;
    }
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      router.replace("/(tabs)/marketplace");
    } catch (e: any) {
      setError(e.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const onGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      await loginWithGoogle();
      router.replace("/(tabs)/marketplace");
    } catch (e: any) {
      setError(e.message || "Google sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]} testID="login-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable testID="login-back-btn" onPress={() => router.back()} style={styles.back}>
            <Feather name="arrow-left" size={22} color={theme.colors.onSurface} />
          </Pressable>
          <Text style={styles.kicker}>WELCOME BACK</Text>
          <Text style={styles.title}>Sign in to continue.</Text>

          <View style={styles.fields}>
            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                testID="login-email-input"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={theme.colors.muted}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                testID="login-password-input"
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={theme.colors.muted}
                secureTextEntry
                style={styles.input}
              />
            </View>
          </View>

          {error ? (
            <Text testID="login-error-text" style={styles.error}>{error}</Text>
          ) : null}

          <Pressable testID="login-submit-btn" style={styles.primary} onPress={submit} disabled={loading}>
            {loading ? <ActivityIndicator color={theme.colors.onBrandPrimary} /> : <Text style={styles.primaryText}>Sign in</Text>}
          </Pressable>

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          <Pressable testID="login-google-btn" style={styles.googleBtn} onPress={onGoogle} disabled={loading}>
            <Feather name="chrome" size={18} color={theme.colors.onSurface} />
            <Text style={styles.googleText}>Continue with Google</Text>
          </Pressable>

          <Pressable testID="login-go-register" onPress={() => router.replace("/(auth)/register")} style={styles.footer}>
            <Text style={styles.footerText}>
              New here? <Text style={styles.footerLink}>Create an account</Text>
            </Text>
          </Pressable>

          <View style={styles.hint}>
            <Text style={styles.hintText}>
              Demo: amina@demo.com / demo1234 (entrepreneur) · fatima@demo.com / demo1234 (investor)
            </Text>
          </View>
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
  title: { color: theme.colors.onSurface, fontSize: 32, lineHeight: 38, fontFamily: theme.font.display, marginBottom: theme.spacing.lg },
  fields: { gap: theme.spacing.lg },
  field: { gap: theme.spacing.sm },
  label: { color: theme.colors.onSurfaceTertiary, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  input: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderStrong,
    paddingVertical: theme.spacing.md,
    fontSize: 16,
    color: theme.colors.onSurface,
  },
  primary: {
    backgroundColor: theme.colors.brandPrimary,
    paddingVertical: 16,
    borderRadius: theme.radius.pill,
    alignItems: "center",
    marginTop: theme.spacing.lg,
  },
  primaryText: { color: theme.colors.onBrandPrimary, fontSize: 16, fontWeight: "500" },
  divider: { flexDirection: "row", alignItems: "center", gap: theme.spacing.md, marginVertical: theme.spacing.sm },
  dividerLine: { flex: 1, height: 1, backgroundColor: theme.colors.divider },
  dividerText: { color: theme.colors.muted, fontSize: 12 },
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    paddingVertical: 14,
    borderRadius: theme.radius.pill,
  },
  googleText: { color: theme.colors.onSurface, fontSize: 15, fontWeight: "500" },
  footer: { alignItems: "center", marginTop: theme.spacing.md },
  footerText: { color: theme.colors.muted, fontSize: 14 },
  footerLink: { color: theme.colors.brand, fontWeight: "500", textDecorationLine: "underline" },
  error: { color: theme.colors.error, fontSize: 13 },
  hint: { backgroundColor: theme.colors.surfaceTertiary, padding: theme.spacing.md, borderRadius: theme.radius.md, marginTop: theme.spacing.md },
  hintText: { color: theme.colors.onSurfaceTertiary, fontSize: 12, lineHeight: 18 },
});
