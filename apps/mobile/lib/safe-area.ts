import { useSafeAreaInsets } from "react-native-safe-area-context";

export function useTabTopInset(): number {
  return useSafeAreaInsets().top;
}
