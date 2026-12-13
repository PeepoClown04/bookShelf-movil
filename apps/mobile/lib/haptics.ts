import * as Haptics from "expo-haptics";

export function hapticSuccess(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

export function hapticWarning(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
}

export function hapticSelect(): void {
  void Haptics.selectionAsync();
}
