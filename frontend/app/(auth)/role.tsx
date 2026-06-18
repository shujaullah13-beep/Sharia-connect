import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { theme } from "@/src/theme";
import { useAuth, UserRole } from "@/src/context/auth";

const OPTIONS: { id: UserRole; title: string; description: string; image: string }[] = [
  {
    id: "entrepreneur",
    title: "Entrepreneur",
    description: "Share your vision and raise interest-free capital from values-aligned investors.",
    image: "https://images.pexels.com/photos/29440277/pexels-photo-29440277.jpeg",
  },
  {
    id: "investor",
    title: "Investor",
    description: "Discover ethical projects and earn through profit-sharing or benevolent loans.",
    image: "https://images.unsplash.com/photo-1461695008884-244cb4543d74",
  },
];

export default function RoleSelect() {
  const router = useRouter();
  const { updateProfile } = useAuth();
  const [selected, setSelected] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(false);

  const onContinue = async () => {
    if (!selected) return;
    setLoading(true);
    try {
      await updateProfile({ role: selected });
      router.replace("/(tabs)/marketplace");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]} testID="role-screen">
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.kicker}>CHOOSE YOUR PATH</Text>
        <Text style={styles.title}>How will you shape ethical finance?</Text>
        <View style={{ gap: theme.spacing.lg, marginTop: theme.spacing.xl }}>
          {OPTIONS.map((o) => (
            <Pressable
              key={o.id}
              testID={`role-card-${o.id}`}
              onPress={() => setSelected(o.id)}
              style={[styles.card, selected === o.id && styles.cardActive]}
            >
              <Image source={{ uri: o.image }} style={styles.cardImage} contentFit="cover" />
              <LinearGradient colors={["rgba(28,27,25,0.1)", "rgba(28,27,25,0.85)"]} style={StyleSheet.absoluteFillObject} />
              <View style={styles.cardBody}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardTitle}>{o.title}</Text>
                  {selected === o.id ? (
                    <View style={styles.checkBadge}>
                      <Feather name="check" size={14} color={theme.colors.onBrandPrimary} />
                    </View>
                  ) : null}
                </View>
                <Text style={styles.cardDesc}>{o.description}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Pressable
          testID="role-continue-btn"
          style={[styles.primary, !selected && styles.primaryDisabled]}
          onPress={onContinue}
          disabled={!selected || loading}
        >
          {loading ? <ActivityIndicator color={theme.colors.onBrandPrimary} /> : <Text style={styles.primaryText}>Continue</Text>}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  scroll: { padding: theme.spacing.xl, paddingBottom: theme.spacing.xxl * 3 },
  kicker: { color: theme.colors.muted, fontSize: 11, letterSpacing: 3, fontWeight: "500" },
  title: { color: theme.colors.onSurface, fontSize: 30, lineHeight: 36, fontFamily: theme.font.display, marginTop: theme.spacing.sm },
  card: {
    height: 220,
    borderRadius: theme.radius.lg,
    overflow: "hidden",
    backgroundColor: theme.colors.surfaceTertiary,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cardActive: { borderColor: theme.colors.brand, borderWidth: 2 },
  cardImage: { width: "100%", height: "100%" },
  cardBody: { position: "absolute", left: 0, right: 0, bottom: 0, padding: theme.spacing.lg, gap: theme.spacing.xs },
  cardHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { color: theme.colors.onSurfaceInverse, fontSize: 24, fontFamily: theme.font.display },
  cardDesc: { color: "rgba(253,251,247,0.85)", fontSize: 13, lineHeight: 18 },
  checkBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: theme.colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, padding: theme.spacing.lg, backgroundColor: theme.colors.surface, borderTopWidth: 1, borderTopColor: theme.colors.border },
  primary: { backgroundColor: theme.colors.brandPrimary, paddingVertical: 16, borderRadius: theme.radius.pill, alignItems: "center" },
  primaryDisabled: { opacity: 0.4 },
  primaryText: { color: theme.colors.onBrandPrimary, fontSize: 16, fontWeight: "500" },
});
