import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Image } from "expo-image";
import { Feather } from "@expo/vector-icons";
import { theme } from "@/src/theme";
import { api } from "@/src/api/client";
import { useAuth } from "@/src/context/auth";

interface Conversation {
  conversation_id: string;
  participants: string[];
  participant_names: Record<string, string>;
  last_message: string;
  last_message_at: string;
  project_id?: string;
}

export default function Messages() {
  const router = useRouter();
  const { user } = useAuth();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<Conversation[]>("/conversations");
      setConvs(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const otherName = (c: Conversation) => {
    const otherId = c.participants.find((p) => p !== user?.user_id);
    return (otherId && c.participant_names?.[otherId]) || "Conversation";
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]} testID="messages-screen">
      <View style={styles.header}>
        <Text style={styles.kicker}>CONVERSATIONS</Text>
        <Text style={styles.title}>Messages</Text>
      </View>
      {loading ? (
        <View style={styles.loaderWrap}><ActivityIndicator color={theme.colors.brand} /></View>
      ) : (
        <FlatList
          data={convs}
          keyExtractor={(c) => c.conversation_id}
          contentContainerStyle={{ padding: theme.spacing.lg }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={theme.colors.brand} />}
          renderItem={({ item }) => (
            <Pressable
              testID={`conv-row-${item.conversation_id}`}
              style={styles.row}
              onPress={() => router.push(`/chat/${item.conversation_id}`)}
            >
              <View style={styles.avatar}>
                <Feather name="user" size={18} color={theme.colors.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{otherName(item)}</Text>
                <Text style={styles.preview} numberOfLines={1}>{item.last_message || "Start the conversation"}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={theme.colors.muted} />
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.empty} testID="messages-empty">
              <Image source={{ uri: "https://images.pexels.com/photos/32796489/pexels-photo-32796489.jpeg" }} style={styles.emptyImage} contentFit="cover" />
              <Text style={styles.emptyTitle}>No messages yet.</Text>
              <Text style={styles.emptyText}>Express interest in a project to start a conversation.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  header: { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md, paddingBottom: theme.spacing.sm },
  kicker: { color: theme.colors.muted, fontSize: 11, letterSpacing: 3, fontWeight: "500" },
  title: { color: theme.colors.onSurface, fontSize: 36, fontFamily: theme.font.display },
  loaderWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: theme.spacing.md, paddingVertical: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.divider },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.brandTertiary, alignItems: "center", justifyContent: "center" },
  name: { color: theme.colors.onSurface, fontSize: 15, fontWeight: "500" },
  preview: { color: theme.colors.muted, fontSize: 13, marginTop: 2 },
  empty: { alignItems: "center", padding: theme.spacing.xxl, gap: theme.spacing.md },
  emptyImage: { width: 120, height: 120, borderRadius: theme.radius.lg },
  emptyTitle: { color: theme.colors.onSurface, fontSize: 20, fontFamily: theme.font.display },
  emptyText: { color: theme.colors.muted, fontSize: 13, textAlign: "center" },
});
