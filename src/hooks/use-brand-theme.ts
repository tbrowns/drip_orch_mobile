import { brand } from "@/constants/brand";
import { useColorScheme } from "react-native";

export function useBrandTheme() {
  const colorScheme = useColorScheme();
  const mode = colorScheme === "dark" ? "dark" : "light";

  return {
    mode,
    isDark: mode === "dark",
    colors: brand.themes[mode],
  };
}
