import { Tabs } from "expo-router";
import { BottomNav, TAB_LABELS } from "@/components/BottomNav";
import { useThemeColors } from "@/lib/theme";

/** La barra la pinta BottomNav; el header lo pone cada pantalla en su contenido. */
export default function TabsLayout() {
  const colors = useThemeColors();

  return (
    <Tabs
      // El fondo de la escena también es nuestro: sin esto hereda el claro del tema
      // de navegación y se ve un destello al montar cada pestaña.
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
      tabBar={(props) => <BottomNav {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: TAB_LABELS.index }} />
      <Tabs.Screen name="buscar" options={{ title: TAB_LABELS.buscar }} />
      <Tabs.Screen name="seguimiento" options={{ title: TAB_LABELS.seguimiento }} />
      <Tabs.Screen name="perfil" options={{ title: TAB_LABELS.perfil }} />
    </Tabs>
  );
}
