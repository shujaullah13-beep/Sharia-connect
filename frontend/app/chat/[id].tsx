import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, FlatList, TextInput, Pressable, ActivityIndicator, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { theme } from "@/src/theme";
import { api } from "@/src/api/client";
import { useAuth } from "@/src/context/auth";

interface Message {
  message_id: string;
  conversation_id: string;
  sender_id: string;
  sender_name: string;
  body: string;
  created_at: string;
}

interface Conversation {
  conversation_id: string;
  participants: string[];
  participant_names: Record<string, string>;
  project_id?: string;
}

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [conv, setConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const listRef = useRef<FlatList>(null);

  const load = useCallback(async () => {
    const [conversations, msgs] = await Promise.all([
      api<Conversation[]>("/conversations"),
      api<Message[]>(`/conversations/${id}/messages`),
    ]);
    setConv(conversations.find((c) => c.conversation_id === id) || null);
    setMessages(msgs);
    setLoading(false);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 50);
  }, [id]);

  useEffect(() => { load(); }, [load]);
  // Light polling for new messages
  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const msgs = await api<Message[]>(`/conversations/${id}/messages`);
        setMessages(msgs);
      } catch {}
    }, 5000);
    return () => clearInterval(t);
  }, [id]);

  const send = async () => {
    if (!body.trim()) return;
    setSending(true);
    try {
      const m = await api<Message>(`/conversations/${id}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: body.trim() }),
      });
      setMessages((prev) => [...prev, m]);
      setBody("");
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    } finally {
      setSending(false);
    }
  };

  const otherName = conv
    ? conv.participant_names?.[conv.participants.find((p) => p !== user?.user_id) || ""] || "Conversation"
    : "Conversation";

  return (
    <SafeAreaView style={styles.container} edges={["top"]} testID="chat-screen">
      <View style={styles.header}>
        <Pressable testID="chat-back-btn" onPress={() => router.back()} style={styles.iconBtn}>
          <Feather name="arrow-left" size={22} color={theme.colors.onSurface} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>{otherName}</Text>
          {conv?.project_id ? (
            <Pressable testID="chat-project-link" onPress={() => router.push(`/project/${conv.project_id}`)}>
              <Text style={styles.headerLink}>View project</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {loading ? (
        <View style={styles.loaderWrap}><ActivityIndicator color={theme.colors.brand} /></View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.message_id}
            contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.sm }}
            renderItem={({ item }) => {
              const mine = item.sender_id === user?.user_id;
              return (
                <View style={[styles.bubbleWrap, mine ? { alignItems: "flex-end" } : { alignItems: "flex-start" }]}>
                  <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
                    <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{item.body}</Text>
                  </View>
                </View>
              );
            }}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyText}>Start the conversation. Share your intent and questions.</Text>
              </View>
            }
          />
          <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <TextInput
              testID="chat-input"
              value={body}
              onChangeText={setBody}
              placeholder="Write a message…"
              placeholderTextColor={theme.colors.muted}
              style={styles.composerInput}
              multiline
            />
            <Pressable testID="chat-send-btn" style={styles.sendBtn} onPress={send} disabled={sending || !body.trim()}>
              {sending ? <ActivityIndicator color={theme.colors.onBrandPrimary} /> : <Feather name="send" size={18} color={theme.colors.onBrandPrimary} />}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface },
  header: { flexDirection: "row", alignItems: "center", padding: theme.spacing.md, gap: theme.spacing.sm, borderBottomWidth: 1, borderBottomColor: theme.colors.divider },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { color: theme.colors.onSurface, fontSize: 16, fontWeight: "500" },
  headerLink: { color: theme.colors.brand, fontSize: 12, marginTop: 2, textDecorationLine: "underline" },
  loaderWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  bubbleWrap: {},
  bubble: { maxWidth: "78%", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  bubbleMine: { backgroundColor: theme.colors.brandPrimary, borderBottomRightRadius: 6 },
  bubbleOther: { backgroundColor: theme.colors.surfaceTertiary, borderBottomLeftRadius: 6 },
  bubbleText: { color: theme.colors.onSurface, fontSize: 15, lineHeight: 21 },
  bubbleTextMine: { color: theme.colors.onBrandPrimary },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: theme.spacing.sm, padding: theme.spacing.md, borderTopWidth: 1, borderTopColor: theme.colors.divider, backgroundColor: theme.colors.surface },
  composerInput: { flex: 1, maxHeight: 120, minHeight: 44, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: theme.colors.surfaceTertiary, borderRadius: 22, color: theme.colors.onSurface, fontSize: 15 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", padding: theme.spacing.xl },
  emptyText: { color: theme.colors.muted, fontSize: 14, textAlign: "center" },
});
