import { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/src/context/auth";
import { theme } from "@/src/theme";

export default function Index() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/(auth)/welcome");
    else if (!user.role) router.replace("/(auth)/role");
    else router.replace("/(tabs)/marketplace");
  }, [user, loading, router]);

  return (
    <View style={styles.container} testID="splash-loader">
      <ActivityIndicator color={theme.colors.brandPrimary} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surface, alignItems: "center", justifyContent: "center" },
});
