import { View, type ViewProps } from "react-native";

import { type ThemeColor } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useTheme } from "@/hooks/use-theme";

export type ThemedViewProps = ViewProps & {
  lightColor?: string;
  darkColor?: string;
  type?: ThemeColor;
};

export function ThemedView({
  style,
  lightColor,
  darkColor,
  type,
  ...otherProps
}: ThemedViewProps) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const override = scheme === "dark" ? darkColor : lightColor;
  const backgroundColor = override ?? (type ? theme[type] : undefined);

  return (
    <View
      style={[backgroundColor ? { backgroundColor } : null, style]}
      {...otherProps}
    />
  );
}
