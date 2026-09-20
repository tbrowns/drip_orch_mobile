import { Image } from "expo-image";
import { version } from "expo/package.json";
import { StyleSheet, useColorScheme, View } from "react-native";

import { ThemedText } from "./themed-text";

export function WebBadge() {
  const scheme = useColorScheme();

  return (
    <View style={styles.container}>
      <ThemedText style={styles.versionText}>v{version}</ThemedText>
      <Image
        source={
          scheme === "dark"
            ? require("@/assets/images/expo-badge-white.png")
            : require("@/assets/images/expo-badge.png")
        }
        style={styles.badgeImage}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: 8,
    padding: 20,
  },
  versionText: {
    textAlign: "center",
    fontSize: 12,
    lineHeight: 16,
    color: "#6B7280",
  },
  badgeImage: {
    width: 123,
    aspectRatio: 123 / 24,
  },
});
