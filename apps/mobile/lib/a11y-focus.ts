import { AccessibilityInfo, type TextInputInstance } from "react-native";

export function moveAccessibilityFocus(node: TextInputInstance | null): void {
  if (node === null) return;
  AccessibilityInfo.sendAccessibilityEvent(node, "focus");
}
