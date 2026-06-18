import React, { useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { theme } from "@/src/theme";
import { useAuth } from "@/src/context/auth";

export default function Profile() {
  const router = useRouter();
  const { user, logout, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.full_name || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [location, setLocation] = useState(user?.location || "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await updateProfile({ full_name: name, bio, location });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const onLogout = async () => {
    await logout();
    router.replace("/(auth)/welcome");
  };

  if (!user) return null;

  return (
    <SafeAreaView style={styles.container} edges={["top"]} testID="profile-screen">
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl }}>
        <Text style={styles.kicker}>YOUR ACCOUNT</Text>
        <Text style={styles.title}>Profile</Text>

        <View style={styles.avatarRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarInitials}>{(user.full_name || user.email).slice(0, 1).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{user.full_name}</Text>
            <Text style={styles.email}>{user.email}</Text>
            <View style={styles.roleBadge}>
              <Feather name={user.role === "investor" ? "trending-up" : "feather"} size={11} color={theme.colors.onBrandTertiary} />
              <Text style={styles.roleBadgeText}>{user.role === "investor" ? "Investor" : "Entrepreneur"}</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionLabel}>Personal details</Text>
            {!editing ? (
              <Pressable testID="profile-edit-btn" onPress={() => setEditing(true)}>
                <Text style={styles.linkText}>Edit</Text>
              </Pressable>
            ) : null}
          </View>
          {editing ? (
            <View style={{ gap: theme.spacing.lg }}>
              <View style={styles.field}>
                <Text style={styles.label}>Full name</Text>
                <TextInput testID="profile-name-input" value={name} onChangeText={setName} style={styles.input} placeholderTextColor={theme.colors.muted} />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>Bio</Text>
                <TextInput testID="profile-bio-input" value={bio} onChangeText={setBio} multiline style={[styles.input, { minHeight: 80 }]} placeholderTextColor={theme.colors.muted} placeholder="Share your story" />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>Location</Text>
                <TextInput testID="profile-location-input" value={location} onChangeText={setLocation} style={styles.input} placeholderTextColor={theme.colors.muted} placeholder="City, Country" />
              </View>
              <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
                <Pressable testID="profile-cancel-btn" style={[styles.secondaryBtn, { flex: 1 }]} onPress={() => { setEditing(false); setName(user.full_name || ""); setBio(user.bio || ""); setLocation(user.location || ""); }}>
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable testID="profile-save-btn" style={[styles.primaryBtn, { flex: 1 }]} onPress={save} disabled={saving}>
                  {saving ? <ActivityIndicator color={theme.colors.onBrandPrimary} /> : <Text style={styles.primaryBtnText}>Save</Text>}
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={{ gap: theme.spacing.md }}>
              <Text style={styles.detail}>{user.bio || "No bio yet."}</Text>
              {user.location ? <Text style={styles.metaItem}>{user.location}</Text> : null}
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Account</Text>
          <Pressable testID="profile-logout-btn" style={styles.logoutBtn} onPress={onLogout}>
            <Feather name="log-out" size={16} color={theme.colors.error} />
            <Text style={styles.logoutText}>Sign out</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  kicker: { color: theme.colors.muted, fontSize: 11, letterSpacing: 3, fontWeight: "500" },
  title: { color: theme.colors.onSurface, fontSize: 36, fontFamily: theme.font.display, marginBottom: theme.spacing.xl },
  avatarRow: { flexDirection: "row", gap: theme.spacing.lg, alignItems: "center", paddingBottom: theme.spacing.xl, borderBottomWidth: 1, borderBottomColor: theme.colors.divider },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: theme.colors.brand, alignItems: "center", justifyContent: "center" },
  avatarInitials: { color: theme.colors.onBrandPrimary, fontSize: 28, fontFamily: theme.font.display },
  name: { color: theme.colors.onSurface, fontSize: 20, fontFamily: theme.font.display },
  email: { color: theme.colors.muted, fontSize: 13, marginTop: 2 },
  roleBadge: { flexDirection: "row", alignSelf: "flex-start", alignItems: "center", gap: 4, backgroundColor: theme.colors.brandTertiary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: theme.radius.pill, marginTop: 6 },
  roleBadgeText: { color: theme.colors.onBrandTertiary, fontSize: 11, fontWeight: "500", letterSpacing: 0.5 },
  section: { marginTop: theme.spacing.xl },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: theme.spacing.md },
  sectionLabel: { color: theme.colors.onSurfaceTertiary, fontSize: 12, letterSpacing: 2, textTransform: "uppercase" },
  linkText: { color: theme.colors.brand, fontWeight: "500", textDecorationLine: "underline" },
  detail: { color: theme.colors.onSurface, fontSize: 15, lineHeight: 22 },
  metaItem: { color: theme.colors.muted, fontSize: 13 },
  field: { gap: theme.spacing.sm },
  label: { color: theme.colors.onSurfaceTertiary, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  input: { borderBottomWidth: 1, borderBottomColor: theme.colors.borderStrong, paddingVertical: 10, fontSize: 15, color: theme.colors.onSurface },
  primaryBtn: { backgroundColor: theme.colors.brandPrimary, paddingVertical: 14, borderRadius: theme.radius.pill, alignItems: "center" },
  primaryBtnText: { color: theme.colors.onBrandPrimary, fontSize: 15, fontWeight: "500" },
  secondaryBtn: { paddingVertical: 14, borderRadius: theme.radius.pill, alignItems: "center", borderWidth: 1, borderColor: theme.colors.borderStrong },
  secondaryBtnText: { color: theme.colors.onSurface, fontSize: 15, fontWeight: "500" },
  logoutBtn: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm, paddingVertical: theme.spacing.md, borderTopWidth: 1, borderTopColor: theme.colors.divider, marginTop: theme.spacing.md },
  logoutText: { color: theme.colors.error, fontSize: 15, fontWeight: "500" },
});
