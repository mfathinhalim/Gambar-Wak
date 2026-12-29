import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useColorScheme } from "react-native";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import AppTabs from "@/components/app-tabs";
import { ProcessorWebView } from "@/components/processor-webview";
import { AdsRemovedProvider } from "@/hooks/use-ads-removed";

SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <AdsRemovedProvider>
        <AnimatedSplashOverlay />
        <AppTabs />
        <ProcessorWebView />
      </AdsRemovedProvider>
    </ThemeProvider>
  );
}
