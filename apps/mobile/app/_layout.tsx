import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { StyleSheet, StatusBar } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import LoraBold from "../assets/fonts/Lora-Bold.ttf";
import LoraRegular from "../assets/fonts/Lora-Regular.ttf";
import { IdentityGate } from "@/components/IdentityGate";
import { ApiConfigContext, createQueryClient, resolveApiConfig } from "@/lib/api";
import { hydrateThemePreference } from "@/lib/theme-preference-storage";
import { dark, fontFamily, useThemeColors } from "@/lib/theme";

void SplashScreen.preventAutoHideAsync();

const apiConfig = resolveApiConfig();
const queryClient = createQueryClient();

export default function RootLayout() {
  const colors = useThemeColors();
  const [loaded, fontError] = useFonts({
    [fontFamily.display]: LoraRegular,
    [fontFamily.displayBold]: LoraBold,
  });

  // Tiñe la ventana nativa y alinea los iconos de la barra con la paleta efectiva (no solo el esquema del sistema).
  const isDark = colors === dark;
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  useEffect(() => {
    // Con la fuente rota el splash se queda para siempre: mejor abrir con la del
    // sistema que no abrir.
    if (loaded || fontError !== null) void SplashScreen.hideAsync();
  }, [fontError, loaded]);

  useEffect(() => {
    hydrateThemePreference().catch(() => {});
  }, []);

  if (!loaded && fontError === null) return null;

  return (
    <>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      <GestureHandlerRootView style={[styles.root, { backgroundColor: colors.background }]}>
      <QueryClientProvider client={queryClient}>
        <ApiConfigContext.Provider value={apiConfig}>
          <IdentityGate>
            <Stack
              screenOptions={{
                headerTitleStyle: { fontFamily: fontFamily.displayBold },
                headerStyle: { backgroundColor: colors.background },
                headerTintColor: colors.text,
                contentStyle: { backgroundColor: colors.background },
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="scan" options={{ animation: "fade_from_bottom" }} />
              <Stack.Screen name="register" options={{ animation: "fade_from_bottom" }} />
              <Stack.Screen name="pending" options={{ animation: "fade_from_bottom" }} />
              <Stack.Screen name="book/[clientId]" options={{ animation: "slide_from_right" }} />
            </Stack>
          </IdentityGate>
        </ApiConfigContext.Provider>
      </QueryClientProvider>
      </GestureHandlerRootView>
    </>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
