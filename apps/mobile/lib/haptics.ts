import * as Haptics from "expo-haptics";

/**
 * El idioma háptico de la app, en un solo lugar: éxito al terminar algo cuyo
 * resultado sale de la vista, aviso cuando algo se rechaza o se destruye. Una
 * acción cancelada no vibra, porque cancelar no es un error.
 */
export function hapticSuccess(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

export function hapticWarning(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
}

/** Cambio de estado sin salir de la pantalla: una estrella, una opción. */
export function hapticSelect(): void {
  void Haptics.selectionAsync();
}
