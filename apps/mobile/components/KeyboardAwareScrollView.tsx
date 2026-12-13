import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type Ref } from "react";
import {
  Keyboard,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type ScrollViewProps,
  type TextInputInstance,
  type ViewInstance,
} from "react-native";
import { computeKeyboardScrollY, keyboardEventScreenY, type KeyboardMeasure } from "@/lib/keyboard";
import { spacing } from "@/lib/theme";

const DEFAULT_EXTRA_TOP = 40;
const DEFAULT_EXTRA_BOTTOM = spacing.xl;

export interface KeyboardScrollFocusHandlers {
  onFocus: (node: TextInputInstance | null) => void;
  onBlur: (node: TextInputInstance | null) => void;
  onContentSizeChange: (node: TextInputInstance | null) => void;
}

const KeyboardScrollContext = createContext<KeyboardScrollFocusHandlers | null>(null);

export function useKeyboardScrollFocus(): KeyboardScrollFocusHandlers | null {
  return useContext(KeyboardScrollContext);
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref != null) {
    ref.current = value;
  }
}

export interface KeyboardAwareScrollViewProps extends ScrollViewProps {
  ref?: Ref<ScrollViewInstance>;
  extraTop?: number;
  extraBottom?: number;
}

export function KeyboardAwareScrollView({
  ref,
  extraTop = DEFAULT_EXTRA_TOP,
  extraBottom = DEFAULT_EXTRA_BOTTOM,
  style,
  onScroll,
  onLayout,
  children,
  ...rest
}: KeyboardAwareScrollViewProps) {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const viewportRef = useRef<ViewInstance>(null);
  const scrollYRef = useRef(0);
  const keyboardVisibleRef = useRef(false);
  const keyboardScreenYRef = useRef(0);
  const focusedInputRef = useRef<TextInputInstance | null>(null);
  const lastViewportHeightRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  const scheduleReveal = useCallback(() => {
    if (!keyboardVisibleRef.current || focusedInputRef.current === null) return;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const viewportNode = viewportRef.current;
      const inputNode = focusedInputRef.current;
      if (!keyboardVisibleRef.current || viewportNode === null || inputNode === null) return;

      viewportNode.measureInWindow((_vx, viewportTop, _vw, viewportHeight) => {
        if (!keyboardVisibleRef.current || focusedInputRef.current !== inputNode) return;
        inputNode.measureInWindow((_ix, fieldTop, _iw, fieldHeight) => {
          if (!keyboardVisibleRef.current || focusedInputRef.current !== inputNode) return;
          const viewportBottom =
            keyboardScreenYRef.current > 0
              ? Math.min(viewportTop + viewportHeight, keyboardScreenYRef.current)
              : viewportTop + viewportHeight;

          const nextY = computeKeyboardScrollY({
            scrollY: scrollYRef.current,
            viewportTop,
            viewportBottom,
            fieldTop,
            fieldHeight,
            marginTop: extraTop,
            marginBottom: extraBottom,
          });

          if (nextY !== null) {
            scrollRef.current?.scrollTo({ y: nextY, animated: true });
          }
        });
      });
    });
  }, [extraBottom, extraTop]);

  useEffect(() => {
    const onShow = (event: KeyboardMeasure) => {
      keyboardVisibleRef.current = true;
      keyboardScreenYRef.current = keyboardEventScreenY(event);
      scheduleReveal();
    };
    const onHide = () => {
      keyboardVisibleRef.current = false;
      keyboardScreenYRef.current = 0;
    };

    const subscriptions = [
      Keyboard.addListener("keyboardWillShow", onShow),
      Keyboard.addListener("keyboardDidShow", onShow),
      Keyboard.addListener("keyboardWillHide", onHide),
      Keyboard.addListener("keyboardDidHide", onHide),
    ];

    return () => {
      for (const subscription of subscriptions) subscription.remove();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [scheduleReveal]);

  const contextValue = useMemo<KeyboardScrollFocusHandlers>(
    () => ({
      onFocus: (node) => {
        focusedInputRef.current = node;
        if (keyboardVisibleRef.current) scheduleReveal();
      },
      onBlur: (node) => {
        if (focusedInputRef.current === node) {
          focusedInputRef.current = null;
        }
      },
      onContentSizeChange: (node) => {
        if (keyboardVisibleRef.current && focusedInputRef.current === node) {
          scheduleReveal();
        }
      },
    }),
    [scheduleReveal],
  );

  const handleViewportLayout = (event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height;
    const changed = Math.abs(height - lastViewportHeightRef.current) > 1;
    lastViewportHeightRef.current = height;
    if (changed && keyboardVisibleRef.current) {
      scheduleReveal();
    }
    onLayout?.(event);
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollYRef.current = event.nativeEvent.contentOffset.y;
    onScroll?.(event);
  };

  return (
    <KeyboardScrollContext.Provider value={contextValue}>
      <View ref={viewportRef} style={[styles.viewport, style]} onLayout={handleViewportLayout}>
        <ScrollView
          {...rest}
          ref={(node) => {
            scrollRef.current = node;
            assignRef(ref, node);
          }}
          style={styles.scroll}
          scrollEventThrottle={16}
          onScroll={handleScroll}
        >
          {children}
        </ScrollView>
      </View>
    </KeyboardScrollContext.Provider>
  );
}

const styles = StyleSheet.create({
  viewport: { flexShrink: 1 },
  scroll: { flexGrow: 1, flexShrink: 1 },
});
