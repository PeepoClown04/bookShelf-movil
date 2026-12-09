import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import LoraBold from "../assets/fonts/Lora-Bold.ttf";
import LoraRegular from "../assets/fonts/Lora-Regular.ttf";
import { IdentityGate } from "@/components/IdentityGate";
import { ApiConfigContext, createQueryClient, resolveApiConfig } from "@/lib/api";
import { hydrateThemePreference } from "@/lib/theme-preference-storage";
import { fontFamily, useThemeColors } from "@/lib/theme";

// El splash se queda hasta que las fuentes esten listas; si no, el titulo
// aparece un instante en la fuente del sistema y luego salta.
void SplashScreen.preventAutoHideAsync();

const apiConfig = resolveApiConfig();
const queryClient = createQueryClient();

export default function RootLayout() {
  const colors = useThemeColors();
  const [loaded, fontError] = useFonts({
    [fontFamily.display]: LoraRegular,
    [fontFamily.displayBold]: LoraBold,
  });

  // La ventana nativa también tiene fondo: sin teñirla, el tramo entre el splash y
  // el primer frame se ve blanco aunque todo lo demás sea oscuro.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  useEffect(() => {
    // Con la fuente rota el splash se queda para siempre: mejor abrir con la del
    // sistema que no abrir.
    if (loaded || fontError !== null) void SplashScreen.hideAsync();
  }, [fontError, loaded]);

  // La preferencia guardada se aplica al montar: hasta que llega, la app abre
  // con el tema del sistema. Si la lectura falla, queda «system».
  useEffect(() => {
    hydrateThemePreference().catch(() => {});
  }, []);

  if (!loaded && fontError === null) return null;

  return (
    <GestureHandlerRootView style={[styles.root, { backgroundColor: colors.background }]}>
      <QueryClientProvider client={queryClient}>
        <ApiConfigContext.Provider value={apiConfig}>
          <IdentityGate>
            <Stack
              screenOptions={{
                headerTitleStyle: { fontFamily: fontFamily.displayBold },
                // Sin esto la barra queda blanca sobre un cuerpo oscuro en modo noche.
                headerStyle: { backgroundColor: colors.background },
                headerTintColor: colors.text,
                // El fondo de la escena es nuestro: es la capa que se veía blanca
                // durante las transiciones entre pantallas.
                contentStyle: { backgroundColor: colors.background },
              }}
            >
              {/* La barra inferior y los títulos de cada destino los pinta el grupo. */}
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              {/* Los flujos entran desde abajo; el detalle, desde el costado. La
                  dirección dice si es un paso del mismo trabajo o un destino nuevo. */}
              <Stack.Screen name="scan" options={{ animation: "slide_from_bottom" }} />
              <Stack.Screen name="register" options={{ animation: "slide_from_bottom" }} />
              <Stack.Screen name="pending" options={{ animation: "slide_from_bottom" }} />
              <Stack.Screen name="book/[clientId]" options={{ animation: "slide_from_right" }} />
              {/* El borrador es un alta a medio camino: entra como el detalle. */}
              <Stack.Screen name="draft/[isbn]" options={{ animation: "slide_from_right" }} />
            </Stack>
          </IdentityGate>
        </ApiConfigContext.Provider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
