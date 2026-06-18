import React from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { theme } from "@/src/theme";

export default function Welcome() {
  const router = useRouter();
  return (
    <View style={styles.container} testID="welcome-screen">
      <Image
        source={{ uri: "https://images.pexels.com/photos/29440277/pexels-photo-29440277.jpeg" }}
        style={StyleSheet.absoluteFillObject}
        contentFit="cover"
      />
      <LinearGradient
        colors={["rgba(28,27,25,0.15)", "rgba(28,27,25,0.55)", "rgba(28,27,25,0.92)"]}
        style={StyleSheet.absoluteFillObject}
      />
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <ScrollView contentContainerStyle={styles.content} bounces={false}>
          <View style={{ flex: 1 }} />
          <View style={styles.brand}>
            <Text style={styles.kicker}>AMANAH INVEST</Text>
            <Text style={styles.title}>Ethical capital, shared destiny.</Text>
            <Text style={styles.subtitle}>
              A trust-first marketplace connecting entrepreneurs with investors through Sharia-compliant,
              interest-free contracts.
            </Text>
          </View>
          <View style={styles.actions}>
            <Pressable
              testID="welcome-get-started-btn"
              style={styles.primaryBtn}
              onPress={() => router.push("/(auth)/register")}
            >
              <Text style={styles.primaryBtnText}>Begin your journey</Text>
            </Pressable>
            <Pressable
              testID="welcome-signin-link"
              style={styles.secondaryBtn}
              onPress={() => router.push("/(auth)/login")}
            >
              <Text style={styles.secondaryBtnText}>I already have an account</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surfaceInverse },
  content: { flexGrow: 1, paddingHorizontal: theme.spacing.xl, paddingBottom: theme.spacing.xl, paddingTop: theme.spacing.xl },
  brand: { gap: theme.spacing.md },
  kicker: { color: theme.colors.brandTertiary, fontSize: 12, letterSpacing: 4, fontWeight: "500" },
  title: { color: theme.colors.onSurfaceInverse, fontSize: 38, lineHeight: 44, fontFamily: theme.font.display, fontWeight: "400" },
  subtitle: { color: "rgba(253,251,247,0.85)", fontSize: 15, lineHeight: 22, marginTop: theme.spacing.sm },
  actions: { marginTop: theme.spacing.xxl, gap: theme.spacing.md },
  primaryBtn: {
    backgroundColor: theme.colors.surface,
    paddingVertical: 16,
    borderRadius: theme.radius.pill,
    alignItems: "center",
  },
  primaryBtnText: { color: theme.colors.brand, fontSize: 16, fontWeight: "500" },
  secondaryBtn: { paddingVertical: 14, alignItems: "center" },
  secondaryBtnText: { color: theme.colors.onSurfaceInverse, fontSize: 14, textDecorationLine: "underline" },
});
